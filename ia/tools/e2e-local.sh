#!/usr/bin/env bash
# E2E local: servicio Go (repo en memoria) + gateway (AUTH_MODE=dev) + export estático del front.
# Recorre el mismo flujo que la UI: 401 sin token, /me, crear, scroll de 3 páginas,
# completar (idempotente), eliminar y 404 posterior. Requiere go, node y curl.
#
# Uso:  ia/tools/e2e-local.sh            (levanta y detiene los servicios)
#       GATEWAY=https://... TOKEN=<Firebase ID token> ia/tools/e2e-local.sh
#         (entorno ya levantado: crea 25 tareas reales y relaja los conteos exactos)
#       FIRESTORE_EMULATOR_HOST=localhost:8088 PROJECT_ID=<id> ia/tools/e2e-local.sh
#         (Go contra el emulador de Firestore con el seed cargado; lo usa scripts-db/setup.sh --emulator --check)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
GO_PORT="${GO_PORT:-18080}"
GW_PORT="${GW_PORT:-18081}"
TOKEN="${TOKEN:-local-dev-token}"
LOGDIR="$(mktemp -d)"
PIDS=()

# Cada servicio corre en su propio grupo (setsid) para detener también a los hijos.
cleanup() { for p in "${PIDS[@]}"; do kill -- "-$p" 2>/dev/null || true; done; }
trap cleanup EXIT

wait_for() { for _ in $(seq 1 60); do curl -fs "$1" >/dev/null 2>&1 && return 0; sleep 0.5; done; echo "timeout: $1"; exit 1; }

FRESH=false  # true = repo en memoria recién creado: se pueden exigir conteos exactos
SEEDED=false # true = Go contra el emulador de Firestore con scripts-db/seed cargado
if [[ -z "${GATEWAY:-}" ]]; then
  if [[ -n "${FIRESTORE_EMULATOR_HOST:-}" ]]; then
    SEEDED=true
    REPO_ENV=(FIRESTORE_EMULATOR_HOST="$FIRESTORE_EMULATOR_HOST" FIRESTORE_PROJECT_ID="${PROJECT_ID:?PROJECT_ID requerido con el emulador}")
  else
    FRESH=true
    REPO_ENV=(USE_MEMORY_REPO=true)
  fi
  if curl -fs "http://localhost:$GO_PORT/healthz" >/dev/null 2>&1 || curl -fs "http://localhost:$GW_PORT/healthz" >/dev/null 2>&1; then
    echo "Los puertos $GO_PORT/$GW_PORT ya están en uso; detén esos procesos o cambia GO_PORT/GW_PORT."; exit 1
  fi
  (cd "$ROOT/sources/service-go" && go build -o "$LOGDIR/server" ./cmd/server)
  (cd "$ROOT/sources/service-go" && exec env PORT=$GO_PORT "${REPO_ENV[@]}" setsid "$LOGDIR/server" >"$LOGDIR/go.log" 2>&1) &
  PIDS+=($!)
  wait_for "http://localhost:$GO_PORT/healthz"
  (cd "$ROOT/sources/gateway" && NODE_ENV=test PORT=$GW_PORT AUTH_MODE=dev GO_SERVICE_URL="http://localhost:$GO_PORT" \
     GO_SERVICE_AUDIENCE= FRONTEND_ORIGINS=http://localhost:3000 OAS_PATH="$ROOT/oas/openapi.yaml" \
     exec setsid node --import tsx src/server.ts >"$LOGDIR/gateway.log" 2>&1) &
  PIDS+=($!)
  GATEWAY="http://localhost:$GW_PORT"
  wait_for "$GATEWAY/healthz"
fi

PASS=0; FAIL=0
check() { if [[ "$2" == "$3" ]]; then echo "  ok   $1"; PASS=$((PASS+1)); else echo "  FAIL $1 (esperado '$3', obtenido '$2')"; FAIL=$((FAIL+1)); fi; }
# Como el front: Content-Type solo cuando hay cuerpo (Fastify rechaza JSON vacío con 400).
api() { local ct=(); [[ " $* " == *" -d "* ]] && ct=(-H 'Content-Type: application/json')
        curl -s -o "$LOGDIR/body.json" -w '%{http_code}' -H "Authorization: Bearer $TOKEN" "${ct[@]}" "$@"; }
jq_() { node -e "const b=JSON.parse(require('fs').readFileSync('$LOGDIR/body.json','utf8'));console.log($1)"; }

echo "E2E contra $GATEWAY"

echo "1. Sin sesión no hay tareas"
check "GET /tasks sin token -> 401" "$(curl -s -o /dev/null -w '%{http_code}' "$GATEWAY/api/v1/tasks")" 401
check "token inválido -> 401" "$(curl -s -o /dev/null -w '%{http_code}' -H 'Authorization: Bearer nope' "$GATEWAY/api/v1/tasks")" 401

echo "2. Header: /me"
check "GET /me -> 200" "$(api "$GATEWAY/api/v1/me")" 200
if $FRESH; then check "/me trae correo" "$(jq_ 'b.email')" "local-dev@example.com"
else check "/me trae correo" "$(jq_ '/@/.test(b.email)')" true; fi

if $SEEDED; then
  echo "2b. Seed de Firestore visible y aislado por usuario"
  SEED="$ROOT/scripts-db/seed/tasks.json"
  api "$GATEWAY/api/v1/tasks?limit=50" >/dev/null
  check "local-dev ve sus 35 tareas del seed" "$(jq_ 'b.items.length + "/" + b.hasMore')" "35/false"
  check "la primera página trae la más reciente del seed" "$(jq_ 'b.items[0].title')" "Cerrar la sesión de grabación"
  check "fechas del seed vuelven como ISO" "$(jq_ 'b.items.at(-1).createdAt')" "2026-12-01T13:00:00Z"
  OTHER="$(node -p "require('$SEED').tasks.find(t => t.userId !== 'local-dev').id")"
  check "tarea de otro usuario -> 404" "$(api "$GATEWAY/api/v1/tasks/$OTHER")" 404
  check "no se puede borrar una tarea ajena -> 404" "$(api -X DELETE "$GATEWAY/api/v1/tasks/$OTHER")" 404
fi

echo "3. Crear 25 tareas"
created=0
for i in $(seq -w 1 25); do
  [[ "$(api -X POST -d "{\"title\":\"E2E tarea $i\",\"description\":\"creada por e2e-local\"}" "$GATEWAY/api/v1/tasks")" == 201 ]] && created=$((created+1))
done
check "25 POST /tasks -> 201" "$created" 25
check "validación: título vacío -> 422 (OAS)" "$(api -X POST -d '{"title":"   "}' "$GATEWAY/api/v1/tasks")" 422

echo "4. Scroll infinito: 3 páginas de 10"
cursor=""; seen=""; pages=0
for p in 1 2 3; do
  url="$GATEWAY/api/v1/tasks?limit=10${cursor:+&cursor=$cursor}"
  check "página $p -> 200" "$(api "$url")" 200
  n="$(jq_ 'b.items.length')"; seen="$seen $(jq_ "b.items.map(t=>t.id).join(' ')")"
  cursor="$(jq_ 'b.nextCursor ?? ""')"; more="$(jq_ 'b.hasMore')"
  pages=$((pages+1))
  [[ $p -lt 3 ]] && check "página $p trae 10 y hasMore" "$n/$more" "10/true"
  [[ $p -eq 3 ]] && $FRESH && check "página 3 trae 5 y cierra" "$n/$more/$cursor" "5/false/"
done
dups="$(tr ' ' '\n' <<<"$seen" | sed '/^$/d' | sort | uniq -d | wc -l)"
total="$(tr ' ' '\n' <<<"$seen" | sed '/^$/d' | wc -l)"
if $FRESH; then check "25 ids sin duplicados entre páginas" "$total/$dups" "25/0"
else check "sin duplicados entre páginas" "$dups" 0; fi
api "$GATEWAY/api/v1/tasks?limit=1" >/dev/null
check "orden: la más reciente primero" "$(jq_ 'b.items[0].title')" "E2E tarea 25"
ID="$(jq_ 'b.items[0].id')"

echo "4b. Totales del backend (no de la página cargada)"
stats() { api "$GATEWAY/api/v1/tasks/stats" >/dev/null; jq_ 'b.total + "/" + b.pending + "/" + b.completed'; }
check "GET /tasks/stats -> 200" "$(api "$GATEWAY/api/v1/tasks/stats")" 200
IFS=/ read -r T0 P0 C0 <<<"$(stats)"
if $FRESH; then check "stats con 25 tareas" "$T0/$P0/$C0" "25/25/0"
else check "total = pendientes + completadas" "$((P0 + C0))" "$T0"; fi

echo "5. Completar"
check "POST /complete -> 200" "$(api -X POST "$GATEWAY/api/v1/tasks/$ID/complete")" 200
check "status completed + completedAt" "$(jq_ 'b.status + "/" + (b.completedAt!==null)')" "completed/true"
first="$(jq_ 'b.completedAt')"
api -X POST "$GATEWAY/api/v1/tasks/$ID/complete" >/dev/null
check "idempotente (mismo completedAt)" "$(jq_ 'b.completedAt')" "$first"
check "stats tras completar (una sola vez)" "$(stats)" "$T0/$((P0 - 1))/$((C0 + 1))"

echo "6. Eliminar"
check "DELETE -> 204" "$(api -X DELETE "$GATEWAY/api/v1/tasks/$ID")" 204
check "GET tras borrar -> 404" "$(api "$GATEWAY/api/v1/tasks/$ID")" 404
check "stats tras eliminar la completada" "$(stats)" "$((T0 - 1))/$((P0 - 1))/$C0"

echo "7. GraphQL (bonus N8)"
gql() { curl -s -o "$LOGDIR/body.json" -w '%{http_code}' -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d "$1" "$GATEWAY/graphql"; }
check "POST /graphql sin token -> 401" "$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{"query":"{ me { id } }"}' "$GATEWAY/graphql")" 401
check "query me -> 200" "$(gql '{"query":"{ me { email } }"}')" 200
if $FRESH; then check "me.email desde la identidad" "$(jq_ 'b.data.me.email')" "local-dev@example.com"
else check "me.email presente" "$(jq_ '/@/.test(b.data.me.email)')" true; fi
check "tasks(limit:2) -> 200" "$(gql '{"query":"{ tasks(limit: 2) { items { id status } hasMore } }"}')" 200
check "respeta el límite de 2" "$(jq_ 'b.data.tasks.items.length <= 2')" true
check "limit 99 -> 422 en extensions" "$(gql '{"query":"{ tasks(limit: 99) { hasMore } }"}' >/dev/null; jq_ 'b.errors[0].extensions.status')" 422
check "task id inválido -> 422" "$(gql '{"query":"{ task(id: \"nope\") { id } }"}' >/dev/null; jq_ 'b.errors[0].extensions.status')" 422

echo "8. CORS para el front"
check "preflight desde localhost:3000" "$(curl -s -o /dev/null -w '%{http_code}' -X OPTIONS -H 'Origin: http://localhost:3000' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization' "$GATEWAY/api/v1/tasks" | sed 's/^20[04]$/2xx/')" 2xx

echo
echo "Resultado: $PASS ok, $FAIL fallos (logs en $LOGDIR)"
[[ $FAIL -eq 0 ]]
