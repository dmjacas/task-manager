# MCP (Model Context Protocol)

## Sesiones de Claude Code

Las sesiones de Claude Code de este proyecto **no usaron ningún servidor MCP**. Se revisaron los transcripts de las 4 sesiones (`~/.claude/projects/-home-dmjacas-ppm-task-manager/*.jsonl`): todas las llamadas a herramientas fueron nativas (`Bash`, `Write`, `Edit`, `Read`, `Agent`, `ExitPlanMode` y `AskUserQuestion`).

- **Configuración:** el proyecto no tiene `.mcp.json` ni servidores MCP declarados en `~/.claude.json`.
- **Conectores de claude.ai:** estaban disponibles (documentos, artefactos y otros de la organización), pero no se usaron.

Las integraciones con la nube se hicieron con CLIs, no con MCP: `gcloud`, `firebase` y `curl` contra las APIs REST de Google (Identity Toolkit y Firebase Rules). El detalle está en [`ia/tools/README.md`](../tools/README.md).

## Otra sesión de agente

En paralelo trabajó otra sesión, cuyos prompts están en [`ia/prompts/prompts-del-usuario.md`](../prompts/prompts-del-usuario.md). Si esa herramienta usó servidores MCP, sus nombres y su configuración **sin secretos** (sin tokens, rutas privadas ni valores `env`) van en esta carpeta como `<herramienta>.mcp.json`.

> Pendiente: confirmar con la otra sesión si usó MCP.

## Por qué no se usó MCP

El plan (§4) contemplaba MCP de filesystem, Firebase/GCP y Playwright. En la práctica:
- **filesystem:** lo cubren las herramientas nativas del agente;
- **Firebase/GCP:** lo cubren `gcloud` y `firebase`, que ya estaban autenticadas;
- **Playwright:** no se usó; la E2E se hizo por API (`ia/tools/e2e-local.sh`).

Así hubo menos piezas que configurar, sin perder trazabilidad: cada comando queda en el transcript y en la bitácora.
