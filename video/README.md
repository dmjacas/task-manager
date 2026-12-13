# Video del examen

| Dato | Valor |
|---|---|
| Archivo | `Screencast From 2026-12-13 14-22-46.mp4` (757 MB, fuera de git por `*.mp4` en `.gitignore`) |
| Inicio de la grabación | 13-dic-2026, **14:22:46** (hora de Ecuador, UTC-5) |
| Fin de la grabación | **~16:24:54** (última escritura del archivo) |
| Duración | ~2 h 02 min |
| Enlace externo | [Google Drive](https://drive.google.com/file/d/1oC1oyJ_uBAEmQNobdE7TvYWkFn_936DA/view?usp=drive_link) |

## Índice por minuto

Los minutos se calcularon restando el inicio de la grabación (14:22:46) a las marcas de [`ia/log.md`](../ia/log.md) y de la [bitácora de prompts](../ia/prompts/bitacora-sesion-plan-frontend.md): transcripts de Claude Code, commits, revisiones de Cloud Run y reportes de pruebas. Son aproximados (±2 min); conviene revisarlos al ver el video.

| Minuto | Hora | Qué se ve | Requisito | Evidencia en el repo |
|---|---|---|---|---|
| 00:00 | 14:22 | Lectura del PDF del examen y plan v2 en plan mode | E2, E8 | `ia/task-manager.md`, bitácora #1–2 |
| 06:00 | 14:29 | **SDD del front:** spec, plan y tasks; scaffold de Next.js | **N2** | `ia/sdd/`, `ia/prompts/sdd-frontend.md` |
| 09:00 | 14:32 | Instalación de skills del front | E8 | `sources/frontend/skills-lock.json`, `ia/skills/README.md` |
| 24:00 | 14:47 | Servicio Go: repositorio de tareas y primer commit | F4, F7, N9 | commit `cec2f16` |
| 31:00 | 14:54 | Build del front y E2E local | F3–F6, N8 | commit `ee5d146`, `ia/tools/e2e-local.sh` |
| 41:00 | 15:04 | Configuración de Firebase y scripts de despliegue | N5, N6 | commit `9d2b6f8`, `sources/deploy/` |
| 43:00–48:00 | 15:06–15:11 | Scripts de Firestore, emulador y E2E contra el emulador | **N7** | `scripts-db/`, bitácora #11–12 |
| 53:00 | 15:16 | **Agentes BMad** (PM, Architect, SM, Dev, QA) y primer despliegue en Cloud Run | **N1**, N5 | `ia/agents/`, `ia/bmad/`, revisiones `00001`/`00002` |
| 1:07:00 | 15:30 | Ajuste de precisión de timestamps en Firestore | F6 | commit `b257197` |
| 1:16:00 | 15:39 | Stories BMad en Review | **N1** | commit `2edf23a`, `ia/bmad/stories/` |
| 1:20:00 | 15:43 | Estructura de la raíz de la entrega | E8 | bitácora #27 |
| 1:23:00 | 15:46 | SDD v2 y descripciones del **OAS** (Spectral sin warnings) | N2, **N4** | `oas/openapi.yaml`, `ia/prompts/oas-vibecoding.md` |
| 1:26:00 | 15:49 | Redespliegue con identidad interna y verificación de producción | N5 | revisiones `go-00003`, `gateway-00002`, bitácora #29 |
| 1:30:00 | 15:53 | Commits de `/health` y documentación | E4 | `9e61343`, `4a65ede` |
| 1:33:00 | 15:56 | Contenido de `/ia`: skills, MCP, tools y log | E3 | `ia/skills/`, `ia/mcp/`, `ia/tools/`, `ia/log.md` |
| 1:37:00 | ~16:00 | Colecciones **Postman** y **SoapUI** generadas desde el OAS | **E1** | `oas/postman/`, `oas/soapui/` |
| 1:42:00 | 16:05 | Ejecución con newman: local 21/21, prod `Public` 4/4 | **E1** | `oas/postman/reports/` |
| 1:43:00 | 16:06 | Repo público en GitHub | E8 | `github.com/dmjacas/task-manager` |
| 1:47:00 | 16:10 | **GraphQL** (`POST /graphql`, Mercurius) | **N8** | `sources/gateway/src/graphql/` |
| 1:49:00–1:54:00 | 16:12–16:16 | Totales reales en la UI: `GET /api/v1/tasks/stats` en Go, gateway, OAS y front | F4 | commit `c091836`, bitácora #37 |
| 1:57:00 | 16:19–16:20 | Despliegue de Go, gateway y Hosting | N5, N6 | revisiones `go-00005`, `gateway-00005`, release de Hosting 16:20:41 |
| 1:57:30 | 16:20–16:21 | Ejecución de **SoapUI** (`testrunner`): local 79/79, prod `Public` 10/10 | **E1** | `oas/soapui/reports/` |
| ~1:59:00 | ~16:22–16:24 | Prueba con usuario real en producción: login con Google, totales, crear, completar, eliminar, scroll | **F1–F6** | `ia/sdd/tasks.md` T14, story 3.2 AC 4 |

## Puntos clave para el evaluador

- **BMad (N1):** minuto ~53 (agentes) y ~1:16 (stories en Review).
- **SDD (N2):** minuto ~6 (spec inicial) y ~1:23 (v2).
- **OAS con VibeCoding (N4):** minuto ~1:23.
- **Postman y SoapUI (E1):** minutos ~1:37, ~1:42 y ~1:57.
- **Funcionalidad en producción (F1–F6):** minuto ~1:59.
