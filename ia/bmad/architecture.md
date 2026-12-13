# Arquitectura del back-end — Task Manager

> Agente: **Architect (BMad)** · definición en `ia/agents/architect.md`.
> Entradas: `oas/openapi.yaml`, `sources/service-go/`, `sources/gateway/`, `scripts-db/`, Dockerfiles, `firebase.json`, `sources/deploy/`, `ia/tools/e2e-local.sh`.
> El PRD (`ia/bmad/prd.md`) se escribía en paralelo y aún no existía cuando se redactó este documento, así que los requisitos se citan con los ids de `ia/task-manager.md` §1 (F1…F7, N1…N9, E1…E8).
> Todas las referencias `archivo:línea` se verificaron con lectura o `grep` sobre el árbol de trabajo actual.

## 1. Vista de contexto

```mermaid
flowchart LR
  U[Navegador<br/>Next.js export estático] -- "HTTPS + Bearer Firebase ID token" --> GW
  U -- "Google SSO" --> FA[(Firebase Auth)]
  subgraph CR[Cloud Run]
    GW["Gateway Node 26 + Fastify<br/>público (--allow-unauthenticated)"]
    GO["Servicio Go 1.27 + chi<br/>privado (--no-allow-unauthenticated)"]
  end
  GW -- "verifyIdToken" --> FA
  GW -- "Bearer ID token de servicio (aud = URL Go)<br/>+ X-User-Id/Email/Name/Picture" --> GO
  GO -- "SDK servidor (roles/datastore.user)" --> FS[(Firestore Native<br/>colección tasks)]
  H[Firebase Hosting] -. sirve .-> U
  U -. "reglas: deny all" .-x FS
```

- El navegador **nunca** accede a Firestore: `scripts-db/firestore.rules:7-9` niega toda lectura y escritura del cliente.
- La única entrada pública es el gateway (`sources/deploy/deploy.sh:125-131`). El servicio Go es privado (`sources/deploy/deploy.sh:108-114`) y solo la cuenta de servicio del gateway tiene `roles/run.invoker` sobre él (`sources/deploy/deploy.sh:133-138`).

## 2. Componentes por capa

### Servicio Go (`sources/service-go`)

| Paquete | Responsabilidad | Archivo |
|---|---|---|
| `cmd/server` | Composition root: carga la config, elige el repositorio (memoria o Firestore), crea el `http.Server` con timeouts y hace un apagado ordenado con SIGTERM | `cmd/server/main.go:20-75` |
| `internal/config` | Variables de entorno: `PORT`, `FIRESTORE_PROJECT_ID`/`GOOGLE_CLOUD_PROJECT`, `INTERNAL_AUTH_AUDIENCE`, `USE_MEMORY_REPO`, `LOG_LEVEL` | `internal/config/config.go:19-40` |
| `internal/domain` | Entidad `Task`, estados, validación (título ≤120, descripción ≤1000), `StoredTime` y la transición idempotente `Complete` | `internal/domain/task.go`, `update.go` |
| `internal/repository` | Puerto `TaskRepository` y sus adaptadores Firestore y memoria | `task_repository.go`, `firestore_task_repository.go`, `memory_task_repository.go` |
| `internal/pagination` | Cursor keyset opaco (base64url de `createdAt\|id`) y límites 1–50 (10 por defecto) | `internal/pagination/cursor_strategy.go` |
| `internal/middleware` | RequestID, AccessLog, Recover, InternalAuth e Identity | `internal/middleware/middleware.go` |
| `internal/handler` | Router chi y handlers REST; genera el ULID (F7) y mapea errores a RFC 9457 | `router.go`, `task_handler.go` |
| `internal/httpx` | `WriteJSON` y `WriteProblem` (`application/problem+json`) | `internal/httpx/problem.go:12-40` |

### Gateway (`sources/gateway`)

| Módulo | Responsabilidad | Archivo |
|---|---|---|
| `config.ts` | Configuración por entorno, incluidos `AUTH_MODE`, `GO_SERVICE_AUDIENCE` (por defecto la URL de Go en producción), CORS y rate limit | `src/config.ts:28-57` |
| `server.ts` | Arranque, carga opcional de `.env` y apagado ordenado | `src/server.ts` |
| `factory/` | `buildApp` (raíz de composición: CORS, rate limit, auth, errores) y `createTaskHandlers` | `src/factory/app-factory.ts:28-119`, `handler-factory.ts:18-66` |
| `auth/` | Hook Bearer y los verificadores Firebase y Dev | `src/auth/auth-hook.ts`, `token-verifier.ts` |
| `validation/` | Ajv compila los esquemas **desde el mismo** `oas/openapi.yaml` (cuerpo, query y path) | `src/validation/oas-validator.ts:113-171` |
| `services/` | `TaskFacade`, más una caché de `/me` con TTL de 60 s | `src/services/task-facade.ts:12-54` |
| `clients/` | `GoTaskClient`: HTTP hacia Go, token de servicio, cabeceras `X-User-*` y traducción de errores | `src/clients/go-task-client.ts:18-123` |
| `routes/` | Registra las 7 rutas protegidas | `src/routes/tasks.ts:5-13` |
| `errors/` | `ApiProblem` (RFC 9457) | `src/errors/problem.ts:27-84` |

### Datos y contrato

`scripts-db/firestore.rules`, `scripts-db/firestore.indexes.json`, `scripts-db/seed/{seed.mjs,tasks.json}` (38 tareas: 35 de `local-dev` y 3 de `demo-user`), `scripts-db/setup.sh` (`--emulator [--check]` y `--prod [--uid]`) y `oas/openapi.yaml` (OpenAPI, 385 líneas, 8 operaciones).

## 3. Flujo de una petición autenticada

```mermaid
sequenceDiagram
  autonumber
  participant B as Navegador
  participant G as Gateway (Fastify)
  participant FA as Firebase Auth
  participant MD as Metadata server (GCP)
  participant CR as Cloud Run IAM
  participant S as Servicio Go
  participant F as Firestore
  B->>G: GET /api/v1/tasks?limit=10&cursor=… (Authorization: Bearer <Firebase ID token>)
  G->>G: CORS + rate limit (onRequest)
  G->>FA: verifyIdToken(token) [AUTH_MODE=firebase]
  FA-->>G: uid, email, name, picture → UserIdentity
  G->>G: OasValidator.validateQuery("listTasks")
  G->>MD: getIdTokenClient(aud = GO_SERVICE_AUDIENCE)
  MD-->>G: ID token de la SA del gateway
  G->>CR: GET /api/v1/tasks + Bearer de servicio + X-User-* + X-Request-Id
  CR->>S: solo si la SA tiene run.invoker
  S->>S: RequestID → AccessLog → Recover → InternalAuth → Identity
  S->>F: where userId== · orderBy createdAt desc, __name__ desc · startAfter · limit n+1
  F-->>S: documentos
  S-->>G: 200 {items, nextCursor, hasMore}
  G-->>B: 200 (mismo cuerpo) o problem+json
```

Puntos verificados:
- **Token del usuario:** `src/auth/auth-hook.ts:11-24` exige `Bearer` y delega en el verificador. `FirebaseTokenVerifier` adapta el token decodificado a `UserIdentity` (`src/auth/token-verifier.ts:12-24`). El hook se registra como `preHandler` en un scope encapsulado (`src/factory/app-factory.ts:104-107`), así que `/healthz` queda público.
- **Token de servicio:** `GoTaskClient.serviceHeaders` pide un ID token con `google-auth-library` para la audiencia configurada y lo guarda en caché por audiencia. Si la audiencia está vacía, no envía `Authorization` (`src/clients/go-task-client.ts:57-67`).
- **Cabeceras de identidad:** `src/clients/go-task-client.ts:70-76` envía `X-User-Id`, `X-User-Email`, `X-User-Name` (codificado con `encodeURIComponent`), `X-User-Picture` y un `X-Request-Id` nuevo.
- **Confianza en Go:** `IdentityMiddleware` lee esas cabeceras tal cual, sin validarlas, y solo rechaza con 401 si falta `X-User-Id` (`internal/middleware/middleware.go:38-52`). Se ejecuta después de `InternalAuth` (`internal/handler/router.go:26-27`).
- **`/me`:** el gateway lo responde desde el token verificado y la caché de la fachada (`src/services/task-facade.ts:46-53`) sin llamar a Go. El endpoint `/me` de Go (`internal/handler/task_handler.go:219-231`) existe, pero en este flujo no se usa (F2).
- **`AUTH_MODE=dev`:** `src/config.ts:48` lo activa solo si la variable vale exactamente `dev`. En ese modo, `DevTokenVerifier` acepta un único token literal, `local-dev-token`, y devuelve el usuario `DEV_USER_*` (`src/auth/token-verifier.ts:28-36`; la selección está en `src/factory/app-factory.ts:65-69`). Lo usan la E2E y el seed (`local-dev`).

## 4. Modelo de datos y paginación keyset

**Documento `tasks/{ULID}`** (`internal/domain/task.go:33-42`): `id`, `userId`, `userEmail`, `title`, `description`, `status` (`pending|completed`), `createdAt` y `completedAt` (nullable). `userId` y `userEmail` llevan `json:"-"`, así que nunca salen en la API. El id del documento es el mismo ULID (`firestore_task_repository.go:93`), y lo genera `ulid.Make()` en `task_handler.go:121` (F7).

**`domain.StoredTime`** (`internal/domain/task.go:89-94`) normaliza a UTC con precisión de **microsegundos**, que es la resolución que guarda Firestore. Sin esto, la respuesta del `POST` traería nanosegundos, una lectura posterior devolvería el valor truncado y el cursor del cliente no coincidiría con el dato almacenado. Se aplica en `task_handler.go:127` (creación), en `task.go:103` (`completedAt`) y en `firestore_task_repository.go:91`.

**Cursor:** `KeysetStrategy.Encode` = `base64url(createdAt RFC3339Nano | id)` (`internal/pagination/cursor_strategy.go:60-63`). `Decode` valida el formato y devuelve `ErrInvalidCursor`, que el handler convierte en 422 (`task_handler.go:78-82`). El límite va de 1 a 50 con 10 por defecto (`cursor_strategy.go:41-57`), igual que el OAS (`oas/openapi.yaml:72-79`).

**Consulta** (`firestore_task_repository.go:35-68`): `userId == uid`, ordenada por `createdAt DESC` y luego `__name__ DESC`, con `StartAfter(createdAt, docRef)` y `Limit(n+1)`. El elemento extra solo sirve para calcular `hasMore` sin un `count`. El adaptador en memoria replica el mismo orden y el mismo desempate (`memory_task_repository.go:42-56`).

**Índice compuesto requerido** (`scripts-db/firestore.indexes.json:3-21`): `userId ASC, createdAt DESC, __name__ DESC`, desplegado vía `firebase.json` (`firestore.indexes`) y con `setup.sh --prod` (`scripts-db/setup.sh:71`).

```mermaid
flowchart LR
  P1["Página 1<br/>cursor vacío"] -->|"nextCursor = enc(createdAt₁₀, id₁₀)"| P2["Página 2<br/>startAfter(createdAt₁₀, id₁₀)"]
  P2 -->|"nextCursor = enc(createdAt₂₀, id₂₀)"| P3["Página 3<br/>hasMore=false, nextCursor=null"]
```

Ventajas frente a offset: coste O(página), sin duplicados ni saltos si se insertan tareas durante el scroll (F3). La E2E lo comprueba con 3 páginas (10+10+5) y 0 duplicados (`ia/tools/e2e-local.sh:93-103`).

**Aislamiento por usuario:** la lista filtra por `userId`. `Get`, `Update`, `Complete` y `Delete` cargan el documento y devuelven `ErrNotFound` si el dueño no coincide (`firestore_task_repository.go:83`, `113`, `150`, `180`), así que una tarea ajena responde 404 y no 403, para no revelar que existe. Las mutaciones corren en transacciones (`:101`, `:138`, `:168`). `Complete` es idempotente: si la tarea ya estaba completada, no escribe nada y conserva el `completedAt` original (`task.go:98-105`, `firestore_task_repository.go:153`).

## 5. Patrones de diseño (N9)

| Capa | Patrón | `archivo:línea` del `PATTERN:` | Por qué |
|---|---|---|---|
| Go · repositorio | Repository (puerto) | `sources/service-go/internal/repository/task_repository.go:18` | El dominio y los handlers no conocen Firestore, y los tests usan el adaptador en memoria |
| Go · repositorio | Repository (adaptador Firestore) | `sources/service-go/internal/repository/firestore_task_repository.go:18` | Concentra los detalles de Firestore (códigos gRPC, transacciones) en un solo archivo |
| Go · repositorio | Repository (adaptador memoria) | `sources/service-go/internal/repository/memory_task_repository.go:15` | Pruebas unitarias y E2E sin emulador (`USE_MEMORY_REPO=true`) |
| Go · paginación | Strategy | `sources/service-go/internal/pagination/cursor_strategy.go:24` | Se puede cambiar keyset por offset sin tocar el contrato, porque el cursor es opaco |
| Go · repositorio | Strategy (consumidor) | `sources/service-go/internal/repository/firestore_task_repository.go:19` | El repositorio delega la codificación del cursor |
| Go · transporte | Chain of Responsibility | `sources/service-go/internal/handler/router.go:14` | Requisitos transversales (id, log, recover, authN interna, identidad) como eslabones ordenados |
| Go · transporte | Chain of Responsibility (eslabón) | `sources/service-go/internal/middleware/middleware.go:58` | Autenticación servicio a servicio como eslabón independiente |
| Gateway · auth | Chain of Responsibility | `sources/gateway/src/auth/auth-hook.ts:6` | Hook `preHandler` que se puede componer delante de cualquier ruta |
| Gateway · auth | Adapter | `sources/gateway/src/auth/token-verifier.ts:6` | Convierte el `DecodedIdToken` de Firebase en `UserIdentity`, independiente del proveedor |
| Gateway · cliente | Adapter | `sources/gateway/src/clients/go-task-client.ts:15` y el puerto en `src/types.ts:50` | Traduce el contrato público al interno (cabeceras, token de servicio, errores) |
| Gateway · servicio | Facade | `sources/gateway/src/services/task-facade.ts:9` | Las rutas ven una sola API; aquí vive la caché de `/me` |
| Gateway · composición | Factory + DI | `sources/gateway/src/factory/app-factory.ts:25` | Una sola raíz de composición; los tests inyectan un verificador y un servicio falsos |
| Gateway · handlers | Factory | `sources/gateway/src/factory/handler-factory.ts:15` | Los handlers reciben sus dependencias en vez de importar singletons |
| Gateway · validación | Strategy | `sources/gateway/src/validation/oas-validator.ts:105` | La validación sale del OAS: el contrato es la única fuente de verdad (N4) |

Hay 14 comentarios `PATTERN:` en total: 7 en Go y 7 en el gateway. Ambas capas superan el mínimo de 2 que pide N9. Falta `sources/docs/patterns.md`, que exige `ia/task-manager.md`.

## 6. Seguridad

| Aspecto | Implementación | Evidencia |
|---|---|---|
| AuthN del usuario (F1) | Firebase ID token verificado con Admin SDK; sin token o con token inválido → 401 problem+json | `src/auth/auth-hook.ts:11-24`; E2E `ia/tools/e2e-local.sh:61-62` |
| AuthN servicio a servicio | Cloud Run IAM (`--no-allow-unauthenticated` + `run.invoker` solo para la SA del gateway). Como segunda capa, `InternalAuth` valida el ID token de Google si hay audiencia configurada | `sources/deploy/deploy.sh:113,133-138`; `internal/middleware/middleware.go:59-88` |
| AuthZ / aislamiento | Filtro por `userId` y comprobación de dueño en cada operación; tarea ajena → 404 | `firestore_task_repository.go:36,83,113,150,180`; E2E `:77-78` |
| Firestore | Reglas `allow read, write: if false`; solo el SDK servidor con `roles/datastore.user` | `scripts-db/firestore.rules:7-9`; `sources/deploy/deploy.sh:92-96`; `setup.sh:53-54` comprueba el 403 |
| Validación | Doble: Ajv contra el OAS en el gateway (incluido el patrón ULID del `id`, `oas/openapi.yaml:228-235`) y reglas de dominio en Go; JSON estricto (`DisallowUnknownFields`, 1 MiB) | `oas-validator.ts:113-171`; `task_handler.go:247-258` |
| CORS | Lista blanca `FRONTEND_ORIGINS`; métodos y cabeceras explícitos | `src/factory/app-factory.ts:39-51`; `sources/deploy/deploy.sh:131` |
| Rate limit | `@fastify/rate-limit`, 120/min por defecto; respuesta 429 problem+json | `src/factory/app-factory.ts:53-62,83-84` |
| Secretos | No hay claves en el repo: ADC/metadata server en Cloud Run; `NEXT_PUBLIC_FIREBASE_*` es configuración pública | `sources/deploy/README.md`; `sources/deploy/deploy.sh:27-32,47` |
| Contenedores | Go en `distroless/static:nonroot`; gateway con `USER node` | `sources/service-go/Dockerfile:9-15`; `sources/gateway/Dockerfile:16-27` |
| Cabeceras del Hosting | `nosniff`, `X-Frame-Options DENY`, `Referrer-Policy` y `Permissions-Policy` | `firebase.json` (`hosting.headers`) |

## 7. Despliegue y pruebas

```mermaid
flowchart TB
  D[sources/deploy/deploy.sh] --> AR[Artifact Registry]
  D --> CB1["gcloud builds submit sources/service-go"]
  D --> CB2["cloudbuild-gateway.yaml<br/>(contexto = raíz, copia oas/)"]
  CB1 --> RGO["Cloud Run task-manager-go<br/>privado · SA task-manager-go"]
  CB2 --> RGW["Cloud Run task-manager-gateway<br/>público · SA task-manager-gateway"]
  D --> FH["firebase deploy hosting + firestore:rules + firestore:indexes"]
```

| Variable | Local (E2E) | Producción (`deploy.sh`) |
|---|---|---|
| Go `USE_MEMORY_REPO` / `FIRESTORE_EMULATOR_HOST` | memoria o emulador `:8088` | sin definir → Firestore real |
| Go `FIRESTORE_PROJECT_ID` | `PROJECT_ID` | `${PROJECT_ID}` (`deploy.sh:114`) |
| Go `INTERNAL_AUTH_AUDIENCE` | vacío | **no se define** (`deploy.sh:114`) → `InternalAuth` se omite |
| GW `AUTH_MODE` | `dev` | `firebase` (`deploy.sh:131`) |
| GW `GO_SERVICE_AUDIENCE` | vacío (`e2e-local.sh:44`) | URL de Go (`deploy.sh:131`) |
| GW `FRONTEND_ORIGINS` | `http://localhost:3000` | `*.web.app`, `*.firebaseapp.com` |

**Pruebas:**
- Go: `go test ./...` con 16 funciones `Test*` en `domain`, `handler` y `pagination`.
- Gateway: Vitest con 16 casos en `test/app.test.ts` y `test/oas-validator.test.ts`.
- E2E de caja negra: `ia/tools/e2e-local.sh`, con tres modos.
  - Memoria + `AUTH_MODE=dev`: 20 comprobaciones.
  - Emulador con seed vía `scripts-db/setup.sh --emulator --check`.
  - Entorno remoto con `GATEWAY=… TOKEN=…`, como smoke test tras desplegar.
- Contrato: `spectral lint oas/openapi.yaml`.

## 8. ADRs breves

| # | Decisión | Alternativas | Consecuencia |
|---|---|---|---|
| ADR-1 | Gateway Node público + servicio Go privado | Un solo servicio que valide Firebase | Separa el borde (auth, CORS, OAS, rate limit) del dominio. Cuesta un salto de red extra y obliga a confiar en las cabeceras `X-User-*` |
| ADR-2 | Firestore solo desde el servidor (reglas deny-all) | Reglas por `request.auth.uid` y acceso directo del front | Un único punto de autorización. Exige que el back pagine y filtre (F3) |
| ADR-3 | Paginación keyset con cursor opaco | Offset/limit; `count()` | Escala bien y no duplica filas. No permite saltar a una página N y requiere un índice compuesto |
| ADR-4 | ULID como id del sistema | UUID v4; auto-id de Firestore | Ordenable y legible (F7). El desempate del orden usa `__name__` = ULID |
| ADR-5 | Validación desde el OAS (Ajv) | Esquemas escritos a mano en Fastify | El contrato es la fuente única (N4). Si el YAML no carga, el gateway no arranca (`app-factory.ts:64`) |
| ADR-6 | RFC 9457 (problem+json) en ambas capas | Errores propios | El gateway puede reenviar los errores de Go tal cual (`go-task-client.ts:115-123`) |
| ADR-7 | `AUTH_MODE=dev` con token fijo | Emulador de Auth para todo | E2E reproducible sin Google. Es un riesgo si se activa por error (§9) |

## 9. Deuda técnica y riesgos observados

1. **El servicio Go no valida el token de servicio en producción.** `InternalAuth` deja pasar todo si la audiencia está vacía (`internal/middleware/middleware.go:62-64`), y `deploy.sh:114` no define `INTERNAL_AUTH_AUDIENCE`. La única barrera es Cloud Run IAM. Si alguien hace público el servicio o le da `run.invoker` a otra identidad, cualquiera podría suplantar a cualquier usuario enviando `X-User-Id`, porque `IdentityMiddleware` confía ciegamente en esa cabecera (`middleware.go:38-52`). Además, aun con audiencia, `InternalAuth` solo comprueba `aud` e `iss` (`middleware.go:73-84`) y no el `email` de la SA que llama, así que cualquier SA de Google con esa audiencia pasaría. *Mitigación:* definir `INTERNAL_AUTH_AUDIENCE=$GO_URL` en el deploy y validar `payload.Claims["email"]` contra la SA del gateway.
2. **El rate limit no es por usuario.** `keyGenerator` usa `request.user?.id` (`app-factory.ts:56`), pero el plugin corre en `onRequest`, antes del `preHandler` de auth (`:105`), así que `user` siempre es `undefined` y cae a `request.ip`. Además, Fastify no tiene `trustProxy`, así que en Cloud Run `request.ip` es la IP del proxy de Google: en la práctica es un límite **global** compartido (120/min) y fácil de agotar.
3. **`AUTH_MODE=dev` no está bloqueado en producción.** `config.ts:48` lo acepta aunque `NODE_ENV=production`, y `DevTokenVerifier` acepta el literal `local-dev-token` (`token-verifier.ts:32`). Basta un error de configuración para abrir la API. *Mitigación:* lanzar un error si `authMode==="dev" && nodeEnv==="production"`.
4. **Errores 500 sin registro en Go.** `writeInternal` descarta `err` (`task_handler.go:286-289`) y `AccessLog` solo registra el código de estado, así que los fallos de Firestore (p. ej., el índice aún sin estar READY) no dejan rastro.
5. **`X-User-Name` llega codificado.** El gateway lo envía con `encodeURIComponent` (`go-task-client.ts:73`) y Go no lo decodifica (`middleware.go:43`). Hoy no se nota porque `/me` lo resuelve el gateway, pero el endpoint `/me` de Go devolvería el nombre mal.
6. **La caché de `/me` crece sin límite.** `meCache` (`task-facade.ts:13`) nunca expulsa entradas; esto crece con el número de usuarios distintos por instancia.
7. **Código muerto y scripts rotos.** Hay una línea inalcanzable en `deepClone` (`oas-validator.ts:198`). El script `contract` de `package.json` apunta a `test/contract.test.ts`, que no existe, y lo oculta con `|| true`.
8. **Requisitos sin implementar:**
   - GraphQL (N8, opcional): implementado como bonus en `sources/gateway/src/graphql/` (`POST /graphql`, misma fachada y reglas OAS).
   - No existen `sources/docs/patterns.md` (N9) ni las colecciones Postman/SoapUI (E1).
   - El despliegue a Cloud Run (N5) y a Hosting (N6) no se ha ejecutado aún.
   - `deploy/` estaba en la raíz y no en `sources/deploy/` (E8). Resuelto: se movió a `sources/deploy/`.
9. **Índice obligatorio.** Sin el índice de `firestore.indexes.json`, `List` falla en producción con `FAILED_PRECONDITION` y responde 500 (ver punto 4). `setup.sh --prod` lo despliega, pero el índice tarda unos minutos en quedar READY (`setup.sh:72-73`).
