# Bitácora del examen

Horas de Ecuador (UTC-5), 13-dic-2026. Las marcas salen de los transcripts de Claude Code, de los commits y de las fechas de modificación de los archivos. Los prompts y sus resultados están en [`ia/prompts/`](./prompts/).

## Inicio, fin y pausas

| Evento | Hora | Evidencia |
|---|---|---|
| Inicio | **14:20** (primer prompt registrado) | Bitácora #1; primer transcript de Claude Code a las 14:21:57 |
| Grabación | 14:22:46 → ~16:24:54 | `video/Screencast From 2026-12-13 14-22-46.mp4`; índice en [`video/README.md`](../video/README.md) |
| Pausas | **Ninguna** | Confirmado por el candidato; grabación continua de 14:22:46 a ~16:24:54 |
| Fin | **16:34** | Registrado por el candidato al cerrar la bitácora. Duración total: 14:20 → 16:34, sin pausas |

## Línea de tiempo

| Hora | Hito | Evidencia |
|---|---|---|
| 14:20–14:28 | Plan v2 contra el PDF del examen (plan mode) | Bitácora #1–2 |
| 14:29 | Front con SDD: `ia/sdd/` y scaffold de Next.js | Bitácora #3 |
| 14:32 | Skills del front instaladas | `sources/frontend/skills-lock.json` |
| 14:47 | Primer commit: repositorio de tareas (Go) | `cec2f16` |
| 14:54 | Build del front y E2E local | Bitácora #9; `ee5d146` |
| 15:04 | Configuración de Firebase y scripts de despliegue | `9d2b6f8` |
| ~15:06–15:11 | Scripts de DB, emulador y E2E contra Firestore | Bitácora #11–12 |
| 15:16 | Agentes BMad y despliegue inicial en Cloud Run | `ia/agents/`; revisiones `00001`/`00002` |
| 15:30 | Ajuste de precisión de timestamps | `b257197` |
| 15:39 | Stories BMad en Review | `2edf23a` |
| ~15:43 | Estructura de la raíz | Bitácora #27 |
| ~15:46 | SDD v2 y descripciones del OAS | Bitácora #28 |
| 15:49 | Redespliegue con `INTERNAL_AUTH_*` y `TRUST_PROXY` | Revisiones `go-00003`, `gateway-00002` |
| ~15:49 | Verificación de producción y `/health` | Bitácora #29 |
| 15:51–15:53 | Commits de health y documentación | `9e61343`, `4a65ede` |
| ~15:56 | Contenido de `ia/skills`, `ia/mcp`, `ia/tools` y esta bitácora | Bitácora #31 |
