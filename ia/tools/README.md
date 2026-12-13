# Herramientas usadas

| Herramienta | Versión / origen | Para qué | Dónde se ve |
|---|---|---|---|
| **Claude Code** (CLI) | Claude Opus 5.5 | Agente principal: plan, front con SDD, scripts de DB, verificación, despliegue y documentación | [bitácora](../prompts/bitacora-sesion-plan-frontend.md) |
| Subagentes de Claude Code | `general-purpose` | Roles BMad PM, Architect, SM y Dev | [`ia/prompts/bmad-agentes.md`](../prompts/bmad-agentes.md) |
| **BMad Method** | Roles en [`ia/agents/`](../agents/) | Metodología del back-end: PRD → arquitectura → stories → Dev/QA | [`ia/bmad/`](../bmad/) |
| **SDD** (estructura de Spec Kit) | Archivos Markdown, sin CLI | Constitución → spec → plan → tasks del front | [`ia/sdd/`](../sdd/) |
| **Spectral** | `@stoplight/spectral-cli` (npx), regla `spectral:oas` | Lint del contrato OAS (VibeCoding) | [`oas/.spectral.yaml`](../../oas/.spectral.yaml) |
| Ajv (vía gateway) | `sources/gateway/src/validation/oas-validator.ts` | Validar las peticiones contra el mismo `openapi.yaml` en tiempo de ejecución | tests del gateway |
| **Firebase CLI** | `firebase-tools` | Emulador de Firestore, reglas e índices, Hosting | `firebase.json`, `scripts-db/setup.sh` |
| **gcloud** | Google Cloud SDK | Cloud Build, Cloud Run, IAM, Artifact Registry y estado de índices | `sources/deploy/deploy.sh` |
| Go | 1.27 | Servicio de tareas y `go test` | `sources/service-go` |
| Node + npm | ≥ 22 | Gateway (Fastify), front (Next.js) y seed | `sources/gateway`, `sources/frontend`, `scripts-db/seed` |
| Vitest + Testing Library + MSW | ver `package.json` | Tests del gateway (33) y del front (30) | `sources/*/test` |
| Java 21 | OpenJDK | Requisito del emulador de Firestore | `scripts-db/setup.sh` |
| curl | — | Smoke test de producción (401, 403, CORS, Hosting) | bitácora #29 |
| [`e2e-local.sh`](./e2e-local.sh) | script propio | E2E por API: 401, `/me`, crear, scroll de 3 páginas, completar, eliminar. Funciona en local, contra el emulador o contra producción con `GATEWAY` y `TOKEN` | `scripts-db/setup.sh --emulator --check` |

## Uso rápido de `e2e-local.sh`

```bash
ia/tools/e2e-local.sh                                          # Go en memoria + gateway en modo dev
scripts-db/setup.sh --emulator --check                         # lo mismo, contra el emulador de Firestore
GATEWAY=https://<gateway> TOKEN=<Firebase ID token> ia/tools/e2e-local.sh   # producción
```
