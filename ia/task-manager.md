# Plan de implementación — Task Manager + IA (v2)

> Fuente: `02 - Examen práctico Ing. SW IA - v.1.0.pdf`.
> Decisiones fijadas: **Next.js (React 19)**, **Node 26 (gateway)**, **Go 1.27 (servicio)**, **GCP (Cloud Run + Firebase Hosting + Firestore)**.
> Principio rector: priorizar por **peso** del examen y mantener la **simplicidad** (también se evalúa).

---

## Estado actual (13-dic-26, 16:28)

### Resumen
El código está completo y desplegado. Go y el gateway corren en Cloud Run con validación de identidad interna, el front está en Firebase Hosting, y Firestore tiene las reglas y el índice READY. El login con Google está habilitado (1 usuario registrado). El gateway publica `/health` y el bonus `POST /graphql` (revisión `00005-d64`, 16:20). El repo es **público** y `master` está al día con `origin/master` (`c091836`: GraphQL + `GET /api/v1/tasks/stats`), sin cambios pendientes.

✅ **`/tasks/stats` desplegado en las tres capas:** Go `00005-t7g` (16:19), gateway `00005-d64` (16:20) y Hosting (16:20:41; el bundle contiene `tasks/stats`). Verificado con usuario real (16:23). En el árbol local queda sin commit lo de SoapUI (proyecto corregido + reportes) y la documentación.

Lo que más puntos arriesga ahora es la **entrega**: solo queda cerrar `ia/log.md` (pausas y hora de fin), commit/push, zip y correo. La corrida
completa de Postman/SoapUI en prod es **opcional**; solo requiere un Firebase ID
token y está documentada en `oas/README.md`.

### Verificación ejecutada

| Capa | Comando | Resultado |
|---|---|---|
| Servicio Go | `gofmt`, `go vet`, `go test ./...` | ✅ 29 tests de primer nivel; contrato del repositorio en memoria y en el emulador |
| Firestore (emulador) | `scripts-db/setup.sh --emulator --check` | ✅ 24/24; seed idempotente |
| Firestore (prod) | `scripts-db/setup.sh --prod` | ✅ Reglas iguales a las del repo e índice `tasks` READY. Seed omitido (requiere `--uid`) |
| Gateway | `tsc` + `npx vitest run` | ✅ 33/33 (incluye `/health`) |
| Front | `npx vitest run` / `tsc --noEmit` / `next build` | ✅ 30/30; export estático de `/`, `/login` y `/tasks` |
| E2E local (API) | `ia/tools/e2e-local.sh` | ✅ 20/20 |
| OAS | `spectral lint oas/openapi.yaml` | ✅ 0 errores, 0 warnings |
| Postman / SoapUI | JSON/XML bien formados + `curl` de casos borde en local | ✅ newman local 22/22 requests, 52/52 aserciones, con `/tasks/stats` (`oas/postman/reports/local.xml`). ✅ newman prod `--folder Public` 4/4, 8/8 (`reports/prod-public.xml`). ✅ SoapUI 5.7.2 `testrunner` local 3/3 casos, 79/79 aserciones; prod `Public` 10/10 (`oas/soapui/reports/`). La corrida completa en prod es **opcional**: solo requiere un Firebase ID token y está documentada en `oas/README.md` |
| Producción | `curl` / `gcloud run services describe` | ✅ `/api/v1/tasks` sin token, con `local-dev-token` o con un token falso → 401 problem+json. ✅ `/graphql` sin token o con token falso → 401 problem+json. ✅ Go directo → 403. ✅ CORS solo para `web.app`. ✅ Hosting → 200. ✅ `/health` → 200 (revisión `00005-d64`) |

### Estado por requisito

| # | Requisito (peso) | Estado | Evidencia o pendiente |
|---|---|---|---|
| F1 | Google SSO (4) | 🟢 | Proveedor habilitado; prueba con usuario real en producción completada (16:23, confirmada por el usuario) |
| F2 | Header nombre + correo (4) | 🟢 | `AppHeader.tsx` (perfil de Firebase) |
| F3 | Scroll con paginador back (5) | 🟢 | Cursor keyset en Go; tests de página exacta y de estabilidad. Probado en prod con usuario real (16:23) |
| F4 | Listar / crear / completar / eliminar (5) | 🟢 | `tasks/page.tsx` + endpoints. Las tarjetas Pendientes / Completadas / Total usan `GET /api/v1/tasks/stats` (antes contaban solo las páginas cargadas); E2E local 31/31 y emulador 35/35. Desplegado en las tres capas (16:20) y probado con usuario real (16:23) |
| F5 | Tachado (4) | 🟢 | `TaskItem.tsx` con `line-through` |
| F6 | Campos y formato de fecha (5) | 🟢 | `date-strategy.ts` + test |
| F7 | Id del sistema (4) | 🟢 | ULID en Go |
| N1 | BMad ≥2 agentes (5) | 🟢 | `ia/bmad/` (PRD, arquitectura, 7 stories en Review, con commit) + `ia/agents/` (5 agentes) + `ia/prompts/bmad-agentes.md` |
| N2 | SDD front (5) | 🟢 | `ia/sdd/` v2 + `ia/prompts/sdd-frontend.md`. T14 completada (16:23) |
| N3 | Tailwind + font-awesome (3) | 🟢 | Tailwind 3 + FA 7 |
| N4 | OAS VibeCoding (5) | 🟢 | `oas/openapi.yaml` sin warnings + `ia/prompts/oas-vibecoding.md` |
| N5 | Back en Cloud Run (4) | 🟢 | `task-manager-go-00005-t7g` (16:19, con `/tasks/stats`), `task-manager-gateway-00005-d64` (16:20: `/health`, `/graphql`, `/tasks/stats`) |
| N6 | Front en Firebase Hosting (4) | 🟢 | Sitio `dotted-wind-332118` |
| N7 | Firestore + scripts (4) | 🟢 | `setup.sh --emulator` y `--prod`; índice READY |
| N8 | GraphQL + tests (2) | 🟢 | Tests en las 3 capas + E2E. Bonus `POST /graphql` (Mercurius) con `me`, `tasks`, `task` sobre `TaskFacade` y reglas OAS; 7 tests nuevos en el gateway |
| N9 | 2 patrones por capa (4) | 🟢 | `// PATTERN:` + `sources/docs/patterns.md` |
| E1 | SoapUI / Postman (2) | 🟢 | `oas/postman/` (colección + entornos local/prod) y `oas/soapui/` (proyecto 5.x), 10 operaciones REST; ver `oas/README.md`. newman: local 22/22 y prod `Public` 4/4 (reportes JUnit en `oas/postman/reports/`). SoapUI: local 79/79 y prod `Public` 10/10. La corrida completa en prod es **opcional**: solo requiere un Firebase ID token y está documentada paso a paso en `oas/README.md` (sección *Corrida completa en producción*) |
| E2 | Video (estructura `/video`) | 🟢 | Grabación de 14:22:46 a ~16:24:54 (~2 h 02 min) en [Google Drive](https://drive.google.com/file/d/1oC1oyJ_uBAEmQNobdE7TvYWkFn_936DA/view?usp=drive_link); `video/README.md` con índice por minuto |
| E3 | `/ia` completo (5, parte de E8) | 🟢 | `ia/skills/README.md` (5 skills del front + capacidades de Claude), `ia/mcp/README.md` (sin MCP, verificado en los transcripts), `ia/tools/README.md` y `ia/log.md`. Faltan las pausas y la hora de fin en `log.md`, y confirmar el uso de MCP de la otra sesión |
| E4 | `readme.md` (2) | 🟢 | Arquitectura, setup, tests, seguridad y URLs; ya documenta `/health` |
| E8 | Estructura de entrega (5) | 🟡 | Raíz ordenada: `sources/deploy/`, `ia/task-manager.md`, PDF fuera de git, Firebase justificado en la raíz. Faltan los contenidos de E2 y E3 |
| — | Git / repo público | 🟢 | Repo público (API → 200) y `origin/master` = `c091836`. Sin commit: SoapUI corregido + reportes, `oas/README.md`, plan y bitácora |

### Desviaciones respecto al plan (aceptadas)
- **Tailwind 3**, no 4, con `tailwind.config.ts`.
- **El gateway incluye:**
  - validación contra el OAS (Ajv);
  - rate limit por `uid`, o por IP cuando la petición da 401, con `TRUST_PROXY`;
  - `AUTH_MODE=dev`, que se bloquea en producción;
  - `GET` / `PATCH /tasks/{id}`;
  - `X-Request-Id`.
- **El servicio Go** valida el token del gateway (audience + allowlist) y en producción no arranca si falta la configuración.
- **Front:** TanStack Query en `tasks/page.tsx`, store observable para toasts y estado *busy*, y `NEXT_PUBLIC_DEV_TOKEN` solo en local.
- **Firebase:** `firebase.json` y `.firebaserc` en la raíz porque la CLI de Firebase los busca ahí.
- **Health:** el front end de Cloud Run reserva las rutas terminadas en `z`, así que `GET /healthz` en `*.run.app` recibe un 404 de Google. La sonda pública es `/health`; `/healthz` queda para uso local.
- **Proyecto GCP:** `dotted-wind-332118` (compartido con otros servicios), región `southamerica-east1`.

### Hecho hoy
- ✅ Paso 1: `deploy.sh` con `INTERNAL_AUTH_*` y `TRUST_PROXY`, y redespliegue (15:49).
- ✅ Paso 3: estructura de la raíz.
- ✅ Paso 4: SDD v2, prompts SDD/OAS y descripciones del OAS.
- 🟡 Paso 5: `setup.sh --prod`, smoke test sin usuario y diagnóstico de `/healthz`. Falta lo que requiere un usuario real.
- ✅ `/ia` completo (`5edf9b6`, 15:58) y gateway redesplegado con `/health` (15:58).
- 🟡 Colecciones Postman y SoapUI en `oas/` (~16:00). Postman ejecutado: local 21/21, prod `Public` 4/4 (16:05).
- ✅ Paso 7 (bonus): GraphQL `POST /graphql` con `me`, `tasks` y `task`; documentado en el OAS, el README y los patrones (16:10).
- ✅ Totales reales en la UI: `GET /api/v1/tasks/stats` en Go (COUNT de Firestore), gateway, OAS, front, E2E y colecciones (~16:14). Commit `c091836`. ✅ Desplegado en Go, gateway y Hosting (16:19–16:20).
- ✅ SoapUI ejecutado: local 3/3 casos, 79/79 aserciones; prod `Public` 10/10 (16:21).
- ✅ E1 cerrado (16:28): la corrida completa en prod queda como **opcional** (solo requiere un Firebase ID token) y documentada paso a paso en `oas/README.md`.

### Próximos pasos, en orden de puntos en juego
1. ~~**Hacer público el repo**~~ ✅ (16:06): público y con push. Queda hacer commit de lo que está en staging al cerrar cada bloque.
2. ~~**Completar `/ia` (peso 5)**~~ ✅ (~15:56): READMEs de `skills/`, `mcp/` y `tools/` y `ia/log.md`. Quedan dos pendientes: completar las pausas y la hora de fin en `log.md`, y confirmar si la otra sesión usó MCP.
3. ~~**Redesplegar solo el gateway**~~ ✅ (15:58): `00003-x66`, `/health` → 200.
4. ~~**Terminar el despliegue de `/tasks/stats`**~~ ✅ (16:20): Go, gateway y Hosting. La verificación con token va en el paso 5.
5. ~~**Prueba con un usuario real**~~ ✅ (16:23, confirmada por el usuario): login con Google en Hosting, tarjetas con totales reales y recorrido de la UI (crear, completar, eliminar, scroll). Cierra F1, T14 y el AC 4 de la story 3.2.
6. ~~**Postman y SoapUI**~~ ✅ (16:27): newman local 22/22 y prod `Public` 4/4; SoapUI local 79/79 y prod `Public` 10/10. La corrida completa en prod queda **opcional** (solo requiere un Firebase ID token) y documentada en `oas/README.md`; falta mostrar ambas suites en el video.
7. ~~**Video**~~ ✅: grabación en [Google Drive](https://drive.google.com/file/d/1oC1oyJ_uBAEmQNobdE7TvYWkFn_936DA/view?usp=drive_link) e índice por minuto en `video/README.md`. Opcional: revisar los minutos (±2 min).
8. ~~GraphQL, solo si sobra tiempo (peso 2)~~ ✅ (16:10): `POST /graphql` con Mercurius sobre la misma fachada, OAS y 7 tests.
9. Completar pausas y hora de fin en `ia/log.md`; zip de la entrega y correo de finalización.

### Riesgo operativo detectado
Dos sesiones de agente editaron `sources/frontend` al mismo tiempo y se sobrescribieron archivos. **A partir de ahora, un solo agente por carpeta.**

---

## 0. Reglas del examen (impactan el plan)

| Regla | Cómo se cumple |
|---|---|
| Máximo **8 h**, **incluida la subida al repositorio** | Push al terminar cada fase; push final antes de 7:50 |
| Hasta **3 pausas de ≤1 h**; se detiene la grabación y se retoma en el mismo punto | En cada pausa se registra en `ia/log.md` la hora, el último commit (`git log -1 --oneline`) y la pantalla visible. Al volver, la grabación arranca mostrando esa misma pantalla |
| Grabar pantalla siempre (investigación, IA, agentes, prompts) | OBS con pantalla + micrófono; segmentos `video/segmento-0N.mp4`; enlaces externos en `video/README.md` |
| Supervisión de RRHH (presencial o webcam) | Webcam activa durante toda la sesión |
| Inicio y fin dentro de tiempo (peso 2) | Hora de inicio y de fin anotadas en `ia/log.md` |
| "Similitud excesiva" con fuentes externas implica re-validación | Todo el código se genera durante el examen; nada se copia de plantillas propias previas |
| Notificación final | Correo a `lsandoval@grupoasesores.com.mx` con el zip/tar de la estructura de entregables. **Lo envía el candidato manualmente** |

### Preparación previa (fuera del cronómetro, sin escribir código)
- Instalar Node 26+, Go 1.27+, `gcloud`, `firebase-tools`, Git, VS Code, **Postman**, **SoapUI**, OBS y Claude Code.
- Cuenta GCP con créditos y facturación activa; `gcloud auth login` y `firebase login` hechos.
- Comprobar micrófono, webcam y conexión estable.

---

## 1. Requisitos, pesos y trazabilidad

**Orden de prioridad:** primero lo de peso 5, luego lo de peso 4; lo de peso ≤3 solo con holgura (excepto la estructura de entrega y el README, que son obligatorios).

| # | Requisito | Peso | Dónde se cumple |
|---|---|---|---|
| F1 | Login Google SSO; sin acceso a usuarios no autenticados | 4 | Firebase Auth (Google) + `AuthGuard` en Next + 401 en el gateway |
| F2 | Header con nombre y correo de Google | 4 | `GET /api/v1/me` → `AppHeader` (nombre, correo, avatar) |
| F3 | Scroll infinito con paginador en el back-end | **5** | Cursor en Firestore + `useInfiniteQuery` + `IntersectionObserver` |
| F4 | UI simple: listar, crear, completar, eliminar | **5** | `TaskList`, `TaskForm`, `TaskItem` + endpoints REST |
| F5 | Tareas completadas tachadas | 4 | `line-through` condicionado a `status === 'completed'` |
| F6 | id, título, descripción, fecha `dd-mmm-yy`, hora `hh:mm` | **5** | Modelo `Task` + formatter propio (§6) |
| F7 | Id definido por el sistema | 4 | ULID generado en el servicio Go |
| N1 | Back-end con IA usando **BMad**, ≥2 agentes | **5** | BMad Method (PM, Architect, SM, Dev, QA) → `ia/bmad/`, `ia/agents/`, video |
| N2 | Front-end **100% IA** con **SDD** | **5** | GitHub Spec Kit → `ia/sdd/`; sin edición manual del front |
| N3 | Tailwind + font-awesome | 3 | `tailwind.config` + `@fortawesome/react-fontawesome` |
| N4 | OAS RESTful con **VibeCoding** | **5** | `oas/openapi.yaml` + `ia/prompts/oas-*.md` + Spectral |
| N5 | Back-end en Cloud Run | 4 | Gateway (público) + servicio Go (privado) |
| N6 | Front-end en Firebase Hosting | 4 | Next `output: 'export'` → Hosting |
| N7 | Firestore + scripts de estructura y datos | 4 | `scripts-db/` (rules, indexes, seed, `setup.sh`) |
| N8 | Deseable: GraphQL + tests unitarios | 2 | Tests siempre; GraphQL mínimo al final |
| N9 | ≥2 patrones por capa, marcados en el código | 4 | `// PATTERN:` + `sources/docs/patterns.md` |
| E1 | Uso de las herramientas de pre-requisitos (IDE, **SoapUI**, **Postman**, Git) | 2 | Colección Postman + proyecto SoapUI en `oas/`, probados en video |
| E2 | Completitud de requisitos funcionales y no funcionales | 4 | Esta tabla + checklist §8 |
| E3 | Inicio y fin en tiempo | 2 | `ia/log.md` |
| E4 | `readme.md` breve: bajar el código, correr scripts, levantar el proyecto | 2 | `readme.md` raíz |
| E5 | Creatividad visual (efectos, animaciones, transiciones) | 2 | Transiciones Tailwind, skeletons, animación al completar o eliminar |
| E6 | Simplicidad de la lógica | 2 | Alcance recortado (§5) |
| E7 | Buenas prácticas (comentarios, config separada) | 2 | `.env.example`, `config/` por entorno, comentarios útiles |
| E8 | **Estructura de entregables exacta** | **5** | §3 |

---

## 2. Arquitectura

```
Navegador
  └─ Next.js (App Router, export estático)  ── Firebase Hosting
        │ Authorization: Bearer <Firebase ID Token>
        ▼
     Node 26 API Gateway (Fastify)            ── Cloud Run (público)
        auth Firebase · validación · CORS · problem+json · (GraphQL bonus)
        │ service-to-service con ID token de servicio (IAM)
        ▼
     Go 1.27 Service (chi)                    ── Cloud Run (privado)
        dominio · paginación cursor · validación
        ▼
     Firestore Native  tasks/{taskId}
```

### Decisiones
- **Next.js con `output: 'export'`**: se publica como sitio estático en Firebase Hosting y todo corre en Client Components. El token de Firebase se obtiene en el navegador y se envía al gateway.
- **Protección de rutas:** `AuthGuard` en `app/(app)/layout.tsx` + 401 obligatorio del gateway (defensa en profundidad).
- **Gateway** expone la API pública y orquesta las llamadas al servicio Go, como pide el enunciado.
- **Servicio Go privado** (`--no-allow-unauthenticated`): el gateway lo llama con un ID token de su service account (`google-auth-library`).
- **Firestore** con reglas que niegan todo acceso directo del cliente; solo el servicio Go accede con Admin SDK.

### Modelo de datos `tasks/{taskId}`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | string | ULID generado por el servicio |
| `userId` | string | `uid` del token Firebase |
| `title` | string | 1–120, requerido |
| `description` | string | 0–1000 |
| `status` | `pending` \| `completed` | transición idempotente |
| `createdAt` | Timestamp | UTC, servidor |
| `completedAt` | Timestamp \| null | |

Índice compuesto `(userId ASC, createdAt DESC, __name__ DESC)` en `scripts-db/firestore.indexes.json`.

### Contrato REST mínimo (`oas/openapi.yaml`)

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/healthz` | `200 {status:"ok"}` |
| GET | `/api/v1/me` | `200 {id,name,email,picture}` |
| GET | `/api/v1/tasks?limit=10&cursor=` | `200 {items:[Task], nextCursor, hasMore}` |
| POST | `/api/v1/tasks` | `201 Task` (id del sistema) |
| POST | `/api/v1/tasks/{id}/complete` | `200 Task` (idempotente) |
| DELETE | `/api/v1/tasks/{id}` | `204` |

- Opcionales, solo con holgura: `GET /tasks/{id}` y `PATCH /tasks/{id}`.
- Errores RFC 9457 (`application/problem+json`): `401`, `404`, `422`, `500`.
- `limit` entre 1 y 50 (por defecto 10); cursor opaco `base64(createdAt|id)`.
- Bonus GraphQL: `POST /graphql` con la query `tasks(cursor, limit)`, que reutiliza la misma facade.

---

## 3. Estructura del repositorio = estructura de entrega

La raíz contiene **solo** lo que exige el examen (más `.gitignore`):

```
task-manager/
├── sources/
│   ├── frontend/                 # Next.js 16 + React 19 + TS + Tailwind 3 + font-awesome 7 ✅
│   │   ├── app/ (layout, providers, page, (public)/login, (app)/layout, (app)/tasks)
│   │   ├── components/ (AppHeader, AuthGuard, TaskForm, TaskList, TaskItem, InfiniteSentinel, Toast)
│   │   ├── lib/
│   │   │   ├── firebase.ts
│   │   │   ├── auth/auth-context.tsx       # PATTERN: Observer
│   │   │   ├── store/task-store.ts         # PATTERN: Observer (useSyncExternalStore)
│   │   │   ├── api/task-adapter.ts         # PATTERN: Adapter
│   │   │   ├── api/task-api-client.ts      # PATTERN: Facade
│   │   │   ├── format/date-strategy.ts     # PATTERN: Strategy
│   │   │   └── types/task.ts
│   │   ├── test/                           # Vitest + RTL + MSW (7 archivos)
│   │   ├── tailwind.config.ts · vitest.config.ts · .env.example
│   │   └── next.config.mjs                 # output: 'export'
│   ├── gateway/                  # Node 26 + Fastify 5 ✅
│   │   ├── src/ (server, config, auth/, clients/go-task-client, services/task-facade,
│   │   │        factory/{app,handler}-factory, routes/tasks, validation/oas-validator, errors/problem)
│   │   ├── test/ (app, oas-validator)
│   │   ├── .env.example
│   │   └── Dockerfile            # contexto = raíz del repo
│   ├── service-go/               # Go 1.27 ✅
│   │   ├── cmd/server/main.go
│   │   ├── internal/ (domain, repository{firestore,memory}, handler, pagination, middleware, httpx, config)
│   │   └── Dockerfile            # distroless nonroot
│   ├── deploy/                   # deploy.sh, cloudbuild-gateway.yaml, README ✅
│   └── docs/
│       ├── patterns.md           # patrón → archivo:línea → justificación
│       └── adr/                  # ADR-001 stack, ADR-002 export estático
├── video/
│   └── README.md                 # enlaces a segmentos + índice por minuto (BMad, SDD, OAS)
├── oas/
│   ├── openapi.yaml
│   ├── postman_collection.json   # generada desde el OAS
│   └── soapui-project.xml        # generado desde el OAS
├── scripts-db/
│   ├── firestore.rules
│   ├── firestore.indexes.json
│   ├── seed/tasks.json           # ~35 tareas → ≥3 páginas
│   ├── seed/seed.mjs
│   └── setup.sh                  # --emulator | --prod
├── ia/
│   ├── agents/                   # ≥2 definiciones: architect.md, dev.md (+ pm, sm, qa de BMad)
│   ├── bmad/                     # prd.md, architecture.md, stories/
│   ├── sdd/                      # constitution.md, spec.md, plan.md, tasks.md
│   ├── prompts/                  # bmad-*.md, sdd-*.md, oas-*.md
│   ├── skills/
│   ├── mcp/                      # config de servers MCP (sin secretos) + README
│   ├── tools/                    # herramientas usadas (Spectral, Spec Kit, BMad CLI…)
│   ├── task-manager.md           # este plan
│   └── log.md                    # bitácora: hora · prompt · resultado · pausas
├── readme.md
├── firebase.json · .firebaserc   # la CLI de Firebase los exige en la raíz
└── .gitignore
```

---

## 4. Metodologías y evidencia

### BMad (back-end, ≥2 agentes, peso 5)
- Instalar con `npx bmad-method install` y mostrarlo en video.
- Flujo con agentes:
  1. **PM** → `ia/bmad/prd.md`.
  2. **Architect** → `ia/bmad/architecture.md`.
  3. **SM** → `ia/bmad/stories/` (5–7 stories con criterios de aceptación).
  4. **Dev** → implementa story por story.
  5. **QA** → revisión de cada story.
- Las definiciones de los agentes usados se copian o personalizan en `ia/agents/` (mínimo Architect + Dev) y sus prompts en `ia/prompts/bmad-*.md`.

### SDD (front-end 100% IA, peso 5)
- Usar GitHub Spec Kit: `/constitution` → `/specify` → `/plan` → `/tasks` → `/implement`.
- Los artefactos se guardan en `ia/sdd/`, con trazabilidad spec ↔ archivo.
- **No se edita código del front a mano.** Cada corrección se pide con un prompt que queda en `ia/prompts/sdd-*.md` y en `ia/log.md`.

### VibeCoding (OAS, peso 5)
- Prompts conversacionales iterativos en `ia/prompts/oas-*.md` hasta que `npx @stoplight/spectral-cli lint oas/openapi.yaml` no dé errores.
- Importar el OAS en **Postman** y **SoapUI**, exportar la colección y el proyecto a `oas/`, y ejecutarlos contra el entorno desplegado **en video** (cubre E1).

### `ia/` completo
Agentes, prompts, skills, configuración MCP (filesystem, Firebase/GCP, Playwright si se usa), tools y bitácora. Sin claves reales.

---

## 5. Alcance y patrones (simplicidad)

### Patrones: 2 principales por capa, marcados en el código
Cada uso lleva el comentario `// PATTERN: <nombre> — <razón>` y se lista en `sources/docs/patterns.md` con archivo:línea.

Patrones ya implementados y marcados con `PATTERN:` (pendiente: volcarlos con archivo:línea en `sources/docs/patterns.md`):

| Capa | Patrones implementados |
|---|---|
| Back (Go) | **Repository** (`repository/task_repository.go` + adapters Firestore y memoria), **Strategy** (`pagination/cursor_strategy.go`), **Chain of Responsibility** (`handler/router.go`, `middleware/middleware.go`) |
| Back (gateway) | **Facade** (`services/task-facade.ts`), **Adapter** (`clients/go-task-client.ts`, `auth/token-verifier.ts`), **Factory + DI** (`factory/app-factory.ts`, `factory/handler-factory.ts`), **Chain of Responsibility** (`auth/auth-hook.ts`), **Strategy** (`validation/oas-validator.ts`) |
| Front | **Observer** (`auth/auth-context.tsx`, `store/task-store.ts`), **Adapter** (`api/task-adapter.ts`), **Facade** (`api/task-api-client.ts`), **Strategy** (`format/date-strategy.ts`, `InfiniteSentinel.tsx`), **Container/Presentational** (`tasks/page.tsx` ↔ `TaskItem.tsx`) |

### Tests unitarios (estado)
- **Go ✅:** `domain`, `handler` (con repo en memoria) y `pagination`.
- **Gateway ✅:** `app.test.ts` (auth, rutas, problem+json) y `oas-validator.test.ts`, 16 tests.
- **Front ✅:** 7 archivos con RTL y MSW (date-strategy, adapter, api-client, form, item, sentinel, store), 30 tests.
- **E2E local ✅:** `ia/tools/e2e-local.sh` levanta Go (repo en memoria) + gateway (`AUTH_MODE=dev`) y recorre el flujo contra la API, 20 verificaciones. Con `GATEWAY=<url>` y `TOKEN=<id token>` corre contra un entorno ya desplegado.

### Alcance
- Ya implementados de más: PATCH, GET por id, rate limit y validación contra el OAS.
- **No agregar nada nuevo** hasta cerrar los 🔴 de peso 5.

---

## 6. Detalles técnicos críticos

- **Formato de fecha:** `Intl.DateTimeFormat('es')` devuelve `dic.` (con punto) y no sirve. Se usa un formatter propio:
  - Meses fijos `['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic']`.
  - Fecha `dd-mmm-yy` → `13-dic-26`; hora `HH:mm` en 24 h.
  - Zona `America/Guayaquil`, documentada en el README.
  - Cubierto por un test.
- **Firebase Auth:** habilitar el proveedor Google y añadir el dominio de Hosting (`<proyecto>.web.app`) en *Authorized domains*.
  - Login con `signInWithPopup` y fallback a `signInWithRedirect`.
  - `getIdToken()` antes de cada request; un único reintento con `getIdToken(true)` si llega un 401.
- **CORS** del gateway: solo el dominio de Hosting y `http://localhost:3000`.
- **Configuración por entorno:**
  - `.env.example` en cada app.
  - Variables en Cloud Run (`GO_SERVICE_URL`, `FIREBASE_PROJECT_ID`, `ALLOWED_ORIGINS`).
  - `NEXT_PUBLIC_*` para el front.
- **Cold start:** `--min-instances=1` en el gateway y el servicio durante la evaluación.
- **Seed:** `scripts-db/setup.sh --emulator` (local) y `--prod`; despliega las rules e indexes y carga unas 35 tareas para un usuario demo.

---

## 7. Fases de ejecución (≤ 8 h con buffer)

### Fase 0 — Arranque
- [ ] Iniciar OBS; anotar la hora de inicio en `ia/log.md` *(el log no existe aún; registrar la hora real de inicio de forma retroactiva)*.
- [x] `git init` y `.gitignore`.
- [x] Primer commit + remoto en GitHub + push (`origin/master`).
- [ ] Confirmar que el repo es **público**.
- [x] Estructura de raíz exacta: mover `deploy/` → `sources/deploy/`; eliminar `docs/` de la raíz (vacío) y crear `sources/docs/`.
- [ ] `firebase init` (Firestore, Hosting) → `firebase.json` / `.firebaserc` dentro de `sources/frontend/` o en `scripts-db/`; habilitar Google en Auth.

### Fase 1 — BMad ← **prioridad 1 (peso 5, hoy en 🔴)**
- [ ] `npx bmad-method install` (grabado).
- [ ] PM → `ia/bmad/prd.md`; Architect → `ia/bmad/architecture.md` (describiendo el Go + gateway existentes); SM → `ia/bmad/stories/` (5–7 stories).
- [ ] Dev + QA: recorrer cada story contra el código existente, registrar la revisión de QA y los ajustes (p. ej., las warnings de Spectral).
- [ ] `ia/agents/` (mínimo architect.md + dev.md), `ia/prompts/bmad-*.md` y entradas en `ia/log.md`. Push.

### Fase 2 — Servicio Go ✅ (salvo despliegue)
- [x] Dominio + ULID + validaciones + tests de tabla.
- [x] Repository Firestore con cursor keyset + repo en memoria.
- [x] Handlers: list / get / create / patch / complete / delete + middleware de identidad.
- [x] `go test ./...` en verde; Dockerfile distroless.
- [ ] Primer despliegue en Cloud Run (privado) → se hace en la Fase 6.

### Fase 3 — Gateway + OAS ✅ (salvo evidencia)
- [x] OAS 3.1 + reglas propias de Spectral: 0 errores.
- [x] Corregir las 6 warnings (`description` en patch, delete, complete…).
- [x] Fastify: auth Firebase (`AUTH_MODE=dev` para local), validación con el OAS, CORS, rate limit, problem+json.
- [x] Adapter hacia Go con ID token de servicio (`google-auth-library`); `/me`.
- [x] Vitest 16/16.
- [ ] Guardar los prompts de VibeCoding en `ia/prompts/oas-*.md` ← sin esto el peso 5 de N4 queda sin evidencia.

### Fase 4 — Front con SDD 🟡
- [x] Login con Google (popup → redirect), `AuthGuard`, `AppHeader` (nombre, correo, avatar).
- [x] Lista con scroll infinito, formulario, completar (tachado), eliminar, toasts y skeletons.
- [x] Tailwind 3 + font-awesome 7; animaciones (`fade-up`, `pop-in`, `float`, `shimmer`).
- [x] `date-strategy.ts` con tabla fija de meses y zona `America/Guayaquil` (`NEXT_PUBLIC_TIME_ZONE`).
- [x] **Desbloquear el build:** alinear `new SpanishDateFormatStrategy(...)` en `test/date-strategy.test.ts` con el constructor `(timeZone)`; luego `tsc`, `vitest` y `next build` en verde.
- [x] Borrar el sobrante `vitest.config.mts` (Vitest usa `vitest.config.ts`). `tsconfig.tsbuildinfo` ya queda fuera por `.gitignore`.
- [x] Reescribir `ia/sdd/plan.md` y `ia/sdd/tasks.md` según los archivos reales; guardar los prompts en `ia/prompts/sdd-*.md`.
- [x] E2E de API local (`ia/tools/e2e-local.sh`, 20/20): 401, `/me`, crear, 3 páginas, completar, eliminar, CORS.
- [ ] Prueba manual de la UI en el navegador con `NEXT_PUBLIC_DEV_TOKEN` + gateway `AUTH_MODE=dev` + Go con repo en memoria: crear, scroll de 3 páginas, completar y eliminar.

### Fase 5 — Scripts DB y prueba local ✅ (salvo `--prod`)
- [x] `scripts-db/`: `firestore.rules` (deny all), `firestore.indexes.json` (`userId ASC, createdAt DESC, __name__ DESC`), `seed/tasks.json` (35 de `local-dev` + 3 de `demo-user` para el aislamiento) y `setup.sh --emulator|--prod`.
- [x] `seed/seed.mjs`: carga sin dependencias vía REST (`documents:commit`), idempotente por id; `--uid` reasigna el seed a un usuario real en producción; `--reset` solo en el emulador.
- [x] Emulador + seed; E2E contra Firestore (`setup.sh --emulator --check`, 24/24): seed visible, tarea ajena → 404, 3 páginas sin duplicados, completar, eliminar.
- [x] Bug encontrado por esta prueba: Firestore guarda microsegundos y la respuesta de `complete`/`create` traía nanosegundos, así que la misma tarea devolvía dos `completedAt` distintos. Arreglado con `domain.StoredTime` + test.
- [ ] `setup.sh --prod --uid <uid>` en la Fase 6. El emulador **no exige** índices compuestos: confirmar que el índice quede `READY` antes del smoke test.

### Fase 6 — Despliegue y pruebas con herramientas 🔴
- [x] Dockerfiles multi-stage.
- [ ] `gcloud run deploy` del servicio Go (privado) y del gateway (público, `FRONTEND_ORIGINS` = dominio de Hosting, `AUTH_MODE=firebase`).
- [ ] `next build` + `firebase deploy --only hosting,firestore`; dominio de Hosting en *Authorized domains*.
- [ ] Postman y SoapUI contra producción; exportar a `oas/`.
- [ ] Smoke test contra producción: `GATEWAY=<url Cloud Run> TOKEN=<id token> ia/tools/e2e-local.sh` (401, crear, 3 páginas, completar, eliminar) + login y scroll en el navegador. Push.

### Fase 7 — Documentación 🔴
- [ ] `sources/docs/patterns.md` (tabla §5 con archivo:línea).
- [ ] `sources/docs/adr/` (ADR-001 stack, ADR-002 export estático).
- [ ] `readme.md` en la raíz.
- [ ] `video/README.md`.
- [ ] `ia/mcp/`, `ia/skills/` (incluyendo las skills instaladas en `.agents/skills` de frontend y service-go) y `ia/tools/`.

### Fase 8 — Bonus GraphQL (solo si todo lo anterior está en verde)
- [x] `mercurius` en el gateway: query `tasks(cursor, limit)` sobre `task-facade.ts`, más `me` y `task(id)`; mismo auth y rate limit.

### Fase 9 — Entrega (7:30–7:50)
- [ ] Push final; comprobar que el repo es público.
- [ ] Empaquetar `task-manager.zip` con `/sources /video /oas /scripts-db /ia readme.md`.
- [ ] Anotar la hora de fin; detener la grabación.
- [ ] **Enviar el correo** a `lsandoval@grupoasesores.com.mx` con el zip y el enlace al repo y al video.

**Buffer:** 10 min.

---

## 8. Riesgos

| Riesgo | Mitigación |
|---|---|
| Paginar en el cliente en vez del back-end | Cursor del servidor + `hasMore`; nunca traer la colección completa |
| Estructura raíz distinta a la exigida (peso 5) | Árbol §3 creado en la Fase 0; nada de `docs/` en la raíz |
| Pausa mal documentada que lleve a anular el examen | Protocolo de pausa en `ia/log.md` + reanudar mostrando la misma pantalla |
| No evidenciar SoapUI/Postman | Ejecutarlos en video en la Fase 6 y versionar los exports en `oas/` |
| Despliegue (IAM, facturación) consume horas | Primer deploy temprano en la Fase 2 |
| Popup de Google bloqueado o dominio no autorizado | Fallback a redirect; dominio de Hosting en Authorized domains |
| Índice compuesto tarda en propagar | Desplegar los indexes en la Fase 2; probar contra el emulador |
| Cold start en la evaluación | `min-instances=1` |
| Formato `dd-mmm-yy` incorrecto (`dic.`) | Formatter propio con test |
| Front no "100% IA" | Prohibido editar a mano; todo cambio vía prompt registrado |
| Video demasiado grande | Segmentos en almacenamiento externo; enlaces en `video/README.md` |
| Secretos en el repo | `.env.example`, `.gitignore`, variables en Cloud Run |
| Pasar de 8 h | Alcance mínimo (§5); GraphQL al final; buffer |
| Dos agentes editando la misma carpeta | Un agente por carpeta; revisar `git status` antes de cada fase; commits frecuentes |
| `AUTH_MODE=dev` / `NEXT_PUBLIC_DEV_TOKEN` activos en producción | Solo en `.env` locales; verificar las variables de Cloud Run y el build de Hosting antes del smoke test (con `AUTH_MODE=firebase`, el token `local-dev-token` debe dar 401) |
| Back-end hecho sin rastro BMad | Fase 1 inmediata: los artefactos BMad deben describir y revisar el código real, no uno inventado |

---

## 9. Checklist final de aceptación

- [ ] SSO Google operativo; sin sesión no se ve ninguna tarea (401 verificado con `curl`).
- [ ] Header con nombre y correo del usuario.
- [ ] Scroll infinito real contra el back-end (páginas 1→2→3).
- [ ] Crear, listar, completar (tachado) y eliminar.
- [x] Id del sistema; título, descripción, `dd-mmm-yy` y `hh:mm`.
- [x] Tailwind + font-awesome; animaciones y transiciones.
- [x] 2+ patrones por capa marcados con `// PATTERN:` y listados en `patterns.md`.
- [ ] `oas/openapi.yaml` válido (Spectral) y alineado con la implementación.
- [ ] Colección Postman y proyecto SoapUI en `oas/`, ejecutados en video.
- [ ] Evidencia BMad (≥2 agentes) y SDD en `ia/` y en el video.
- [ ] Gateway y servicio en Cloud Run; front en Firebase Hosting; Firestore con scripts reproducibles. *(Cloud Run y Hosting ya están desplegados; falta `setup.sh --prod` y redesplegar con las variables `INTERNAL_AUTH_*`.)*
- [ ] Tests unitarios en verde (`go test`, `vitest`) y E2E (`ia/tools/e2e-local.sh`); GraphQL si hubo holgura. *(En verde en la última corrida del agente Dev, ~15:30: Go, gateway 32/32, E2E 20/20, emulador 24/24; el front, 30/30, es de una corrida anterior. Repetirlos antes de la entrega.)*
- [ ] `readme.md` reproducible desde cero.
- [ ] Raíz exacta: `/sources /video /oas /scripts-db /ia readme.md`.
- [ ] Horas de inicio y fin y pausas registradas en `ia/log.md`.
- [ ] Repo público, zip generado y correo de finalización enviado.
