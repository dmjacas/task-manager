#!/usr/bin/env bash
# Prepara Firestore para Task Manager de forma reproducible.
#
#   scripts-db/setup.sh --emulator            emulador + reglas + seed; queda corriendo (Ctrl+C para salir)
#   scripts-db/setup.sh --emulator --check    lo mismo, corre la E2E contra Firestore (emulador) y termina
#   scripts-db/setup.sh --prod [--uid <uid> --email <correo>]
#                                             despliega reglas e índice; con --uid carga el seed para ese usuario
#
# Requisitos: firebase-tools y node. El emulador necesita Java 21+.
# Producción: gcloud autenticado (`gcloud auth login`) con permisos sobre el proyecto.
# Variables: PROJECT_ID (por defecto, el de .firebaserc), FIRESTORE_PORT (8088, igual que firebase.json).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
PROJECT_ID="${PROJECT_ID:-$(node -p "JSON.parse(require('fs').readFileSync('$ROOT/.firebaserc','utf8')).projects.default")}"
FIRESTORE_PORT="${FIRESTORE_PORT:-8088}"

MODE=""; CHECK=false; UID_ARG=();
while [[ $# -gt 0 ]]; do
  case "$1" in
    --emulator) MODE=emulator ;;
    --prod) MODE=prod ;;
    --check) CHECK=true ;;
    --uid) UID_ARG+=(--uid "$2"); shift ;;
    --email) UID_ARG+=(--email "$2"); shift ;;
    -h|--help) sed -n 2,11p "$0"; exit 0 ;;
    *) echo "Opción desconocida: $1"; exit 2 ;;
  esac
  shift
done
[[ -n "$MODE" ]] || { sed -n 2,11p "$0"; exit 2; }

if [[ "$MODE" == emulator ]]; then
  command -v java >/dev/null || { echo "El emulador de Firestore necesita Java 21+ (p. ej., sudo apt install openjdk-21-jre-headless)."; exit 1; }
  HOST="localhost:$FIRESTORE_PORT"
  if curl -fs "http://$HOST" >/dev/null 2>&1; then
    echo "Ya hay un emulador en $HOST; detenlo antes de continuar."; exit 1
  fi

  LOG="$(mktemp)"
  # Reglas e índice salen de firebase.json (scripts-db/firestore.rules / firestore.indexes.json).
  (cd "$ROOT" && exec setsid firebase emulators:start --only firestore --project "$PROJECT_ID" >"$LOG" 2>&1) &
  EMU=$!
  trap 'kill -- "-$EMU" 2>/dev/null || true' EXIT
  for _ in $(seq 1 120); do curl -fs "http://$HOST" >/dev/null 2>&1 && break; sleep 0.5; done
  curl -fs "http://$HOST" >/dev/null || { echo "El emulador no arrancó:"; tail -20 "$LOG"; exit 1; }
  echo "Emulador de Firestore en $HOST (UI: http://localhost:4000/firestore)"

  node "$HERE/seed/seed.mjs" --project "$PROJECT_ID" --emulator "$HOST" --reset

  # Las reglas niegan todo acceso de clientes: una lectura sin credenciales de administrador debe fallar.
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://$HOST/v1/projects/$PROJECT_ID/databases/(default)/documents/tasks")
  [[ "$code" == 403 ]] && echo "Reglas OK: lectura directa de cliente denegada (403)" || { echo "Reglas: se esperaba 403 y llegó $code"; exit 1; }

  if $CHECK; then
    FIRESTORE_EMULATOR_HOST="$HOST" PROJECT_ID="$PROJECT_ID" "$ROOT/ia/tools/e2e-local.sh"
    exit $?
  fi
  cat <<EOF

Para usarlo con el servicio Go:
  cd sources/service-go && FIRESTORE_EMULATOR_HOST=$HOST FIRESTORE_PROJECT_ID=$PROJECT_ID go run ./cmd/server
Ctrl+C detiene el emulador (los datos no se guardan).
EOF
  wait "$EMU"
fi

if [[ "$MODE" == prod ]]; then
  echo "Desplegando reglas e índice en $PROJECT_ID…"
  (cd "$ROOT" && firebase deploy --only firestore:rules,firestore:indexes --project "$PROJECT_ID" --non-interactive)
  echo "Estado de los índices compuestos (pueden tardar unos minutos en quedar READY):"
  gcloud firestore indexes composite list --project "$PROJECT_ID" --format='table(name.basename(),state)' || true
  if [[ ${#UID_ARG[@]} -gt 0 ]]; then
    node "$HERE/seed/seed.mjs" --project "$PROJECT_ID" "${UID_ARG[@]}"
  else
    echo "Seed omitido: usa --uid <tu uid de Firebase> para cargar las tareas de ejemplo en producción."
  fi
fi
