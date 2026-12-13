#!/usr/bin/env bash
set -Eeuo pipefail

# Builds and deploys Go + gateway to Cloud Run, then the static Next export
# and Firestore rules/indexes to Firebase. This script creates cloud resources.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PROJECT_ID="${PROJECT_ID:-$(gcloud config get-value project 2>/dev/null)}"
REGION="${REGION:-$(gcloud config get-value run/region 2>/dev/null)}"
FIRESTORE_LOCATION="${FIRESTORE_LOCATION:-$REGION}"
REPOSITORY="${ARTIFACT_REGISTRY_REPOSITORY:-task-manager}"
GO_SERVICE="${GO_SERVICE_NAME:-task-manager-go}"
GATEWAY_SERVICE="${GATEWAY_SERVICE_NAME:-task-manager-gateway}"
GO_RUNTIME_SA_NAME="${GO_RUNTIME_SA_NAME:-task-manager-go}"
GATEWAY_RUNTIME_SA_NAME="${GATEWAY_RUNTIME_SA_NAME:-task-manager-gateway}"
FRONTEND_SITE="${FIREBASE_HOSTING_SITE:-dotted-wind-332118}"

if [[ -z "$PROJECT_ID" || "$PROJECT_ID" == "(unset)" ]]; then
  echo "PROJECT_ID no está configurado. Exporta PROJECT_ID antes de ejecutar." >&2
  exit 1
fi
if [[ -z "$REGION" || "$REGION" == "(unset)" ]]; then
  echo "REGION no está configurada. Exporta REGION antes de ejecutar." >&2
  exit 1
fi

for name in NEXT_PUBLIC_FIREBASE_API_KEY NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN NEXT_PUBLIC_FIREBASE_APP_ID; do
  if [[ -z "${!name:-}" ]]; then
    echo "Falta la variable $name (configuración web pública de Firebase)." >&2
    exit 1
  fi
done

if ! command -v gcloud >/dev/null || ! command -v firebase >/dev/null || ! command -v npm >/dev/null; then
  echo "Se requieren gcloud, firebase-tools y npm." >&2
  exit 1
fi

GO_RUNTIME_SA="${GO_RUNTIME_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
GATEWAY_RUNTIME_SA="${GATEWAY_RUNTIME_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
IMAGE_BASE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPOSITORY}"

echo "Proyecto: ${PROJECT_ID}"
echo "Región Cloud Run: ${REGION}"
echo "Ubicación Firestore: ${FIRESTORE_LOCATION}"
echo "Sitio Firebase Hosting: ${FRONTEND_SITE}"
echo "Las variables NEXT_PUBLIC_FIREBASE_* son configuración pública, no secretos."

gcloud config set project "$PROJECT_ID" >/dev/null
gcloud services enable \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  run.googleapis.com \
  firestore.googleapis.com \
  iam.googleapis.com \
  --project "$PROJECT_ID"

# Firestore's location is immutable once the database is created. Use the
# deployment region by default; override FIRESTORE_LOCATION before first run
# if the project's data-residency requirements specify another location.
if ! gcloud firestore databases describe \
  --database='(default)' --project="$PROJECT_ID" >/dev/null 2>&1; then
  gcloud firestore databases create \
    --database='(default)' \
    --location="$FIRESTORE_LOCATION" \
    --type=firestore-native \
    --project="$PROJECT_ID"
fi

if ! gcloud artifacts repositories describe "$REPOSITORY" \
  --location "$REGION" --project "$PROJECT_ID" >/dev/null 2>&1; then
  gcloud artifacts repositories create "$REPOSITORY" \
    --repository-format=docker \
    --location="$REGION" \
    --description="Task Manager container images" \
    --project="$PROJECT_ID"
fi

ensure_service_account() {
  local account_name="$1"
  local account_email="${account_name}@${PROJECT_ID}.iam.gserviceaccount.com"
  if ! gcloud iam service-accounts describe "$account_email" --project "$PROJECT_ID" >/dev/null 2>&1; then
    gcloud iam service-accounts create "$account_name" \
      --display-name="Task Manager ${account_name}" \
      --project "$PROJECT_ID"
  fi
}

ensure_service_account "$GO_RUNTIME_SA_NAME"
ensure_service_account "$GATEWAY_RUNTIME_SA_NAME"

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${GO_RUNTIME_SA}" \
  --role="roles/datastore.user" \
  --condition=None \
  --quiet >/dev/null

echo "Construyendo imágenes..."
gcloud builds submit "${ROOT_DIR}/sources/service-go" \
  --tag="${IMAGE_BASE}/${GO_SERVICE}:latest" \
  --project="$PROJECT_ID"
gcloud builds submit "$ROOT_DIR" \
  --config="${ROOT_DIR}/sources/deploy/cloudbuild-gateway.yaml" \
  --substitutions="_IMAGE=${IMAGE_BASE}/${GATEWAY_SERVICE}:latest" \
  --project="$PROJECT_ID"

GO_URL="$(gcloud run services describe "$GO_SERVICE" \
  --region="$REGION" --project="$PROJECT_ID" \
  --format='value(status.url)' 2>/dev/null || true)"
if [[ -z "$GO_URL" ]]; then
  echo "No existe todavía el servicio Go para resolver INTERNAL_AUTH_AUDIENCE." >&2
  echo "Crea primero el servicio y vuelve a ejecutar este script." >&2
  exit 1
fi

echo "Desplegando servicio Go privado..."
gcloud run deploy "$GO_SERVICE" \
  --image="${IMAGE_BASE}/${GO_SERVICE}:latest" \
  --region="$REGION" \
  --project="$PROJECT_ID" \
  --service-account="$GO_RUNTIME_SA" \
  --no-allow-unauthenticated \
  --set-env-vars="^~^FIRESTORE_PROJECT_ID=${PROJECT_ID}~LOG_LEVEL=info~INTERNAL_AUTH_AUDIENCE=${GO_URL}~INTERNAL_AUTH_ALLOWED_EMAILS=${GATEWAY_RUNTIME_SA}"

echo "Desplegando gateway público..."
gcloud run deploy "$GATEWAY_SERVICE" \
  --image="${IMAGE_BASE}/${GATEWAY_SERVICE}:latest" \
  --region="$REGION" \
  --project="$PROJECT_ID" \
  --service-account="$GATEWAY_RUNTIME_SA" \
  --allow-unauthenticated \
  --set-env-vars="^@^NODE_ENV=production@FIREBASE_PROJECT_ID=${PROJECT_ID}@GO_SERVICE_URL=${GO_URL}@GO_SERVICE_AUDIENCE=${GO_URL}@AUTH_MODE=firebase@TRUST_PROXY=1@FRONTEND_ORIGINS=https://${FRONTEND_SITE}.web.app,https://${FRONTEND_SITE}.firebaseapp.com@LOG_LEVEL=info"

gcloud run services add-iam-policy-binding "$GO_SERVICE" \
  --region="$REGION" \
  --project="$PROJECT_ID" \
  --member="serviceAccount:${GATEWAY_RUNTIME_SA}" \
  --role="roles/run.invoker" \
  --quiet >/dev/null

GATEWAY_URL="$(gcloud run services describe "$GATEWAY_SERVICE" \
  --region="$REGION" --project="$PROJECT_ID" \
  --format='value(status.url)')"
if [[ -z "$GATEWAY_URL" ]]; then
  echo "No se pudo obtener la URL del gateway." >&2
  exit 1
fi

echo "Compilando export estático de Next..."
(
  cd "$ROOT_DIR/sources/frontend"
  NEXT_PUBLIC_API_BASE_URL="$GATEWAY_URL" \
  NEXT_PUBLIC_FIREBASE_API_KEY="$NEXT_PUBLIC_FIREBASE_API_KEY" \
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="${NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN}" \
  NEXT_PUBLIC_FIREBASE_PROJECT_ID="$PROJECT_ID" \
  NEXT_PUBLIC_FIREBASE_APP_ID="$NEXT_PUBLIC_FIREBASE_APP_ID" \
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID="${NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:-}" \
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false \
  NEXT_PUBLIC_DEV_TOKEN= \
  npm run build
)

echo "Publicando Hosting, reglas e índices..."
(
  cd "$ROOT_DIR"
  firebase deploy \
    --project "$PROJECT_ID" \
    --only hosting,firestore:rules,firestore:indexes
)

echo
echo "Despliegue completado:"
echo "  Frontend: https://${FRONTEND_SITE}.web.app"
echo "  Gateway:  ${GATEWAY_URL}"
echo "  Servicio: ${GO_URL} (privado)"
