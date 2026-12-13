# PRD — Task Manager (back-end)

> Agente: **PM (BMad)** · Definición: `ia/agents/pm.md`
> Entradas: `02 - Examen práctico Ing. SW IA - v.1.0.pdf`, `ia/task-manager.md` §1 (trazabilidad), `oas/openapi.yaml` (contrato).
> Alcance: **servicio Go** (`sources/service-go`) + **API gateway Node/Fastify** (`sources/gateway`) + **Firestore**. El front-end (Next.js) se construye con SDD (`ia/sdd/`) y aquí solo aparece como consumidor de la API.

Convenciones para los criterios de aceptación:
`GW` = URL del gateway (local `http://localhost:8081` o Cloud Run); `TOKEN` = Firebase ID token de un usuario Google; `ID` = id de una tarea propia.

---

## 1. Objetivo y contexto

Construir el back-end de una aplicación *To-Do List* en la que cada usuario, autenticado con su cuenta de Google, pueda listar (con scroll infinito paginado en el servidor), crear, completar y eliminar sus tareas. El examen exige un **gateway Node.js** que exponga la API pública y orqueste las llamadas a un **servicio Go** que contiene la lógica de negocio y accede a la base de datos (**Firestore**), todo desplegado en **GCP (Cloud Run)** y desarrollado con IA siguiendo **BMad** con al menos dos agentes. El contrato público es `oas/openapi.yaml` (OpenAPI 3.1).

## 2. Usuarios y escenario principal

| Actor | Descripción |
|---|---|
| Usuario final | Persona con cuenta de Google que gestiona sus propias tareas desde el front-end. |
| Front-end (SDD) | Cliente de la API: obtiene el ID token con Firebase Auth y lo envía como `Authorization: Bearer`. |
| Evaluador | Prueba la API con Postman / SoapUI / `curl` y revisa la evidencia BMad. |

**Escenario principal**
1. El usuario inicia sesión con Google en el front; Firebase emite un ID token.
2. El front llama `GET /api/v1/me` y muestra nombre y correo en el header.
3. El front pide `GET /api/v1/tasks?limit=10`; al hacer scroll envía el `nextCursor` hasta que `hasMore=false`.
4. El usuario crea una tarea (`POST /api/v1/tasks`); el sistema asigna id y fecha de creación.
5. Marca una tarea como completada (`POST /api/v1/tasks/{id}/complete`) y el front la muestra tachada.
6. Elimina una tarea (`DELETE /api/v1/tasks/{id}`).

Flujo técnico: Front → Gateway (verifica token, valida contra el OAS, CORS, rate limit, problem+json) → Servicio Go privado (dominio, paginación, repositorio) → Firestore.

## 3. Requisitos funcionales

| FR | Id examen | Peso | Requisito (back-end) | Criterio de aceptación verificable |
|---|---|---|---|---|
| FR-1 | F1 | 4 | Toda operación `/api/v1/*` exige un Firebase ID token válido emitido tras Google SSO; sin token o con token inválido no hay acceso. | `curl -i $GW/api/v1/tasks` → `401` con `Content-Type: application/problem+json`. Igual con `-H "Authorization: Bearer x"`. Test: `gateway/test/app.test.ts`. |
| FR-2 | F2 | 4 | `GET /api/v1/me` devuelve el perfil de Google del usuario autenticado (`id`, `name`, `email`, `picture`) para el header del front. | `curl -H "Authorization: Bearer $TOKEN" $GW/api/v1/me` → `200` con los 4 campos; `email` igual al de la cuenta usada. |
| FR-3 | F3 | 5 | Listado paginado **en el servidor** con cursor keyset, orden `createdAt DESC, id DESC`. `limit` 1–50 (por defecto 10). Respuesta `{items, nextCursor, hasMore}`; `hasMore` es autoritativo. | Con 25 tareas: 3 llamadas encadenando `cursor=nextCursor` devuelven 10+10+5 sin duplicados ni huecos y la última trae `hasMore=false`, `nextCursor=null`. `limit=0`, `limit=51` o cursor manipulado → `422`. Test: `service-go/internal/pagination`, `ia/tools/e2e-local.sh`. |
| FR-4 | F4 | 5 | Listar tareas: el listado solo contiene tareas del usuario autenticado. | `GET /api/v1/tasks` con `TOKEN` de A no incluye tareas de B (seed con otro `userId`). Test: `scripts-db/setup.sh --emulator --check`. |
| FR-5 | F4 | 5 | Crear tarea con `title` (1–120, recortado; al menos un carácter no blanco) y `description` opcional (0–1000, por defecto `""`). Estado inicial `pending`, `completedAt=null`. | `POST /api/v1/tasks {"title":"Comprar pan"}` → `201`, cabecera `Location: /api/v1/tasks/{id}`, cuerpo `Task`. `{"title":"   "}`, título de 121 caracteres o campos extra → `422` con `errors[]`. |
| FR-6 | F4, F5 | 5 / 4 | Marcar como completada: `status=completed` y `completedAt` con la hora del servidor. Operación **idempotente** (repetirla no cambia `completedAt`). El front usa `status` para mostrar el tachado. | Dos `POST /api/v1/tasks/$ID/complete` → ambos `200`, mismo `completedAt`. Id inexistente o ajeno → `404`. |
| FR-7 | F4 | 5 | Eliminar tarea (borrado físico). | `DELETE /api/v1/tasks/$ID` → `204`; un `GET` o `DELETE` posterior → `404`. |
| FR-8 | F6 | 5 | Cada tarea expone `id`, `title`, `description`, `status`, `createdAt` (ISO-8601 UTC) y `completedAt`. El back entrega el instante exacto; el formato `dd-mmm-yy` / `hh:mm` lo aplica el front. | Respuesta validada contra el schema `Task` del OAS (`additionalProperties: false`); `createdAt` parsea como fecha RFC 3339. |
| FR-9 | F7 | 4 | El id lo genera el sistema (ULID en el servicio Go), nunca el cliente. | El body de `POST` no acepta `id` (`422` si se envía). El id devuelto cumple `^[0-9A-HJKMNP-TV-Z]{26}$`. Test: `service-go/internal/domain`. |
| FR-10 | — (deriva de F1) | — | **Decisión de diseño:** aislamiento por propietario; cada tarea guarda el `uid` del token y una tarea ajena se trata como inexistente. | `GET/complete/DELETE` de una tarea de otro usuario → `404` (no `403`), sin filtrar su existencia. |
| FR-11 | — (contrato) | — | **Decisión de diseño:** `GET /api/v1/tasks/{id}` y `PATCH /api/v1/tasks/{id}` (título y/o descripción; al menos un campo). No los exige el examen; están en el contrato. | `PATCH` con `{}` → `422`; con `{"title":"Nuevo"}` → `200` y el título cambia. Id con formato inválido → `422`. |

## 4. Requisitos no funcionales

| NFR | Id examen | Peso | Categoría | Requisito | Verificación |
|---|---|---|---|---|---|
| NFR-1 | N1 | 5 | Proceso | El back-end se desarrolla con IA usando **BMad** con ≥2 agentes (PM, Architect, SM, Dev, QA). Artefactos en `ia/bmad/` (PRD, arquitectura, stories) y `ia/agents/`; prompts en `ia/prompts/`. | Existen `ia/agents/*.md` (≥2), `ia/bmad/prd.md` y stories que referencian FR/NFR. |
| NFR-2 | N4 | 5 | Contrato | Especificación OpenAPI RESTful generada con VibeCoding (`oas/openapi.yaml`); el gateway valida peticiones contra ese mismo archivo (Ajv). | `spectral lint oas/openapi.yaml` sin errores; payload fuera de schema → `422`. Test: `oas-validator.test.ts`. |
| NFR-3 | F1, N5, N7 | — | Seguridad | Defensa en profundidad: (a) el gateway verifica el ID token con Firebase Admin; (b) el servicio Go es **privado** en Cloud Run (`--no-allow-unauthenticated`) y solo acepta el ID token de la service account del gateway; (c) las reglas de Firestore niegan todo acceso directo del cliente; (d) CORS restringido al dominio de Hosting y `http://localhost:3000`. | `curl` directo al servicio Go sin token de servicio → `401/403`; regla de Firestore desde cliente → `403` (emulador); `Origin` no permitido sin cabecera `Access-Control-Allow-Origin`. |
| NFR-4 | — | — | Seguridad (decisión de diseño) | Rate limit en el gateway por cliente (por defecto 120 req/min, configurable con `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW`). | Superar el límite → `429` en `application/problem+json`. |
| NFR-5 | F3 | 5 | Paginación / rendimiento | La paginación ocurre en Firestore (consulta con `limit+1` y `startAfter`), nunca trayendo la colección completa ni paginando en el gateway o el cliente. Índice compuesto `(userId ASC, createdAt DESC, __name__ DESC)`. | Revisión de `firestore_task_repository.go`; índice en `scripts-db/firestore.indexes.json` en estado `READY` en producción. |
| NFR-6 | — (contrato) | — | Errores | Todos los errores en RFC 9457 (`application/problem+json`): `401`, `404`, `422` (con `errors[]` por campo), `429`, `500`. Sin trazas internas en la respuesta. | Tests del gateway y `e2e-local.sh`. |
| NFR-7 | N5 | 4 | Despliegue | Gateway y servicio Go desplegados en **Cloud Run** (imágenes `node:26-alpine` y distroless) con scripts en el repo. | `curl $GW/healthz` → `200 {"status":"ok"}` contra la URL pública de Cloud Run. |
| NFR-8 | N7 | 4 | Persistencia | Base de datos **Firestore** con scripts para recrear estructura y datos (`scripts-db/`: reglas, índices, seed, `setup.sh --emulator|--prod`). | `scripts-db/setup.sh --emulator --check` en verde; seed idempotente por id. |
| NFR-9 | N8 | 2 | Calidad | Tests unitarios en Go (`go test ./...`) y gateway (`vitest`). **Deseable:** GraphQL `POST /graphql` con `tasks(cursor, limit)` sobre la misma facade. | Ambas suites en verde; GraphQL solo si hay holgura. |
| NFR-10 | N9 | 4 | Diseño | ≥2 patrones de diseño por capa de back, marcados con `// PATTERN:` (Go: Repository, Strategy, Chain of Responsibility; gateway: Facade, Adapter, Factory + DI, Strategy). | `grep -rn "PATTERN:" sources/service-go sources/gateway` muestra ≥2 por capa. |
| NFR-11 | — | — | Observabilidad | Logs estructurados JSON (Go `slog`, logger de Fastify) con método, ruta, estado y latencia; recuperación de *panics* → `500`; `/healthz` sin autenticación para probes. | Petición cualquiera genera una línea JSON en Cloud Logging; `/healthz` → `200` sin token. |
| NFR-12 | E7 | 2 | Configuración | Configuración por variables de entorno y `.env.example`; sin secretos en el repo. `AUTH_MODE=dev` solo para trabajo local. | Arranque con `.env.example` copiado; `AUTH_MODE` ausente ⇒ modo `firebase`. |
| NFR-13 | E1 | 2 | Herramientas | Colección Postman y proyecto SoapUI de la API en `oas/`, probados contra el despliegue. | Archivos presentes y ejecutables contra `GW`. |
| NFR-14 | E4, E8 | 2 / 5 | Entrega | `readme.md` con pasos para bajar, correr scripts y levantar el back; estructura raíz exacta (`sources/`, `video/`, `oas/`, `scripts-db/`, `ia/`, `readme.md`). | Inspección de la raíz del repo. |

## 5. Fuera de alcance

- Todo el front-end (UI, scroll infinito en pantalla, tachado visual, formato `dd-mmm-yy` / `hh:mm`, Tailwind, font-awesome, animaciones): lo cubre SDD (`ia/sdd/`, N2, N3, F5 visual, E5).
- Reabrir una tarea completada (no lo pide el examen; `PATCH` no modifica `status`).
- Borrado lógico, papelera o historial de cambios.
- Compartir tareas entre usuarios, roles o administración.
- Búsqueda, filtros, ordenamiento configurable o etiquetas.
- Proveedores de identidad distintos de Google.
- Despliegue en AWS (se eligió GCP).

## 6. Épicas de back-end

### EP-1 · Identidad y seguridad
Que solo usuarios autenticados con Google accedan a sus propias tareas y que el back no quede expuesto.
- **Incluye:** FR-1, FR-2, FR-10, NFR-3, NFR-4, NFR-12.
- **Componentes:** `gateway/src/auth/*` (verificación de token, hook), propagación de identidad al servicio Go (`X-User-*` + token de servicio), middleware de identidad en Go, reglas de Firestore, CORS y rate limit.
- **Hecho cuando:** `401` sin token, `/me` correcto, tarea ajena → `404`, servicio Go inaccesible sin token de servicio.

### EP-2 · Gestión de tareas y paginación
Ciclo de vida completo de la tarea y listado paginado en el servidor según el contrato.
- **Incluye:** FR-3, FR-4, FR-5, FR-6, FR-7, FR-8, FR-9, FR-11, NFR-2, NFR-5, NFR-6, NFR-10.
- **Componentes:** dominio y validaciones (`internal/domain`), ULID, `pagination/cursor_strategy.go`, handlers Go, facade y cliente Go del gateway, validador OAS, `problem+json`.
- **Hecho cuando:** `e2e-local.sh` en verde (crear, 3 páginas sin duplicados, completar idempotente, eliminar → 404) y respuestas conformes al OAS.

### EP-3 · Persistencia, despliegue y operación
Llevar el back a Firestore y Cloud Run de forma reproducible y demostrable.
- **Incluye:** NFR-1, NFR-7, NFR-8, NFR-9, NFR-11, NFR-13, NFR-14.
- **Componentes:** `firestore_task_repository.go` + repositorio en memoria para tests, `scripts-db/`, Dockerfiles y `sources/deploy/`, `/healthz`, logs, tests, Postman/SoapUI, README.
- **Hecho cuando:** smoke test `GATEWAY=<url> TOKEN=<token> ia/tools/e2e-local.sh` en verde contra producción y `setup.sh --prod` ejecutado con el índice `READY`.

### Matriz de cobertura (pesos del examen)

| Épica | Ids del examen cubiertos | Suma de pesos |
|---|---|---|
| EP-1 | F1, F2 | 8 |
| EP-2 | F3, F4, F5, F6, F7, N4, N9 | 32 |
| EP-3 | N1, N5, N7, N8, E1, E4, E7, E8 | 26 |

## 7. Supuestos y riesgos

### Ambigüedades del enunciado y cómo se resolvieron
1. **"Paginador con back-end" (F3):** se interpreta como paginación por **cursor keyset** (no *offset*), porque Firestore no ofrece *offset* eficiente y el cursor evita duplicados al insertar durante el scroll.
2. **Fecha `dd-mmm-yy` y hora `hh:mm` (F6):** el back entrega `createdAt` en ISO-8601 UTC; el formateo, el idioma de los meses (español) y la zona horaria (`America/Guayaquil`) son responsabilidad del front.
3. **"Ver lista de tareas":** se asume que cada usuario ve **solo sus tareas** (FR-10); el enunciado no lo dice, pero se deriva de F1.
4. **"Eliminar tarea":** borrado físico, sin confirmación en el back.
5. **"Marcar como completada":** transición única e idempotente; no se exige desmarcar.
6. **"Descripción" (F6):** obligatoria en la respuesta, pero opcional al crear (por defecto `""`).
7. **"Orquesta llamadas al servicio en Go":** el gateway autentica, valida y delega; la lógica de negocio y el acceso a datos viven solo en Go.
8. **GraphQL (N8):** "deseable"; se trata como opcional y de menor prioridad.

### Supuestos
- Proyecto GCP con facturación y Firebase Auth (proveedor Google) habilitados; dominio de Hosting autorizado en Firebase Auth.
- Volumen bajo (prueba de examen): una instancia mínima por servicio en Cloud Run es suficiente.

### Riesgos
| Riesgo | Impacto | Mitigación |
|---|---|---|
| Índice compuesto no creado en producción (el emulador no lo exige) | Listado falla con `500` | `setup.sh --prod` + verificar `READY` antes del smoke test |
| Invocación servicio-a-servicio mal configurada (IAM) | Gateway recibe `403` del servicio Go | Rol `run.invoker` a la SA del gateway; smoke test tras desplegar |
| `AUTH_MODE=dev` activo en producción | Acceso sin autenticación | Valor por defecto `firebase`; no se define en el despliegue |
| Falta de evidencia BMad (peso 5) | Pérdida de puntos aunque el código funcione | PRD, arquitectura, stories y prompts versionados en `ia/` |
| Deriva entre OAS e implementación | Clientes (front, Postman) rompen | El gateway valida con el mismo `openapi.yaml`; Spectral en CI local |
| Límite de 8 h del examen | Requisitos sin terminar | Priorizar por peso (5 → 4 → ≤3) |
