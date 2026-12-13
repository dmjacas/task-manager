# MCP (Model Context Protocol)

## Sesiones de Claude Code

Las sesiones de Claude Code de este proyecto **no usaron ningún servidor MCP**. Se revisaron los transcripts de las 5 sesiones (`~/.claude/projects/-home-dmjacas-ppm-task-manager/*.jsonl`): de 550 llamadas a herramientas, **0 fueron MCP**. Todas fueron nativas (`Bash`, `Write`, `Edit`, `Read`, `Agent`, `ExitPlanMode` y `AskUserQuestion`).

- **Configuración:** el proyecto no tiene `.mcp.json`; `mcpServers` está vacío tanto en `~/.claude.json` (global) como en la entrada del proyecto.
- **Conectores de claude.ai:** aparecen en el inventario de herramientas (documentos, artefactos y otros de la organización), pero no se invocaron.

Las integraciones con la nube se hicieron con CLIs, no con MCP: `gcloud`, `firebase` y `curl` contra las APIs REST de Google (Identity Toolkit y Firebase Rules). El detalle está en [`ia/tools/README.md`](../tools/README.md).

## Sesiones de OpenCode

Se revisaron las 3 sesiones de OpenCode de este proyecto en
`~/.local/share/opencode/opencode.db` (tabla `session_part`, `type='tool'`):
**tampoco invocó ninguna herramienta MCP**. Las llamadas fueron
`shell`, `write`, `read`, `edit`, `patch`, `grep`, `glob`, `webfetch`,
`websearch`, `question`, `execute` y `skill`.

- **Servidores disponibles:** la configuración global declara `mui-mcp`
  (2 herramientas) y `ppm-doc` (4), y ambos se conectaron al abrir el proyecto
  (log `mcp connected`, 13-dic 14:10). Estar conectados no equivale a usarlos:
  no hay una sola llamada a esas herramientas en la base de sesiones.
- **Configuración saneada:** [`opencode.mcp.json`](./opencode.mcp.json), sin
  tokens, correos ni variables de entorno.
- **Sin MCP propio:** el repositorio no declara servidores MCP; los dos anteriores
  vienen de la configuración global del equipo.

Con esto quedan confirmadas las dos herramientas: **ninguna sesión del proyecto
usó MCP**, aunque OpenCode los tuviera conectados.

## Por qué no se usó MCP

El plan (§4) contemplaba MCP de filesystem, Firebase/GCP y Playwright. En la práctica:
- **filesystem:** lo cubren las herramientas nativas del agente;
- **Firebase/GCP:** lo cubren `gcloud` y `firebase`, que ya estaban autenticadas;
- **Playwright:** no se usó; la E2E se hizo por API (`ia/tools/e2e-local.sh`).

Así hubo menos piezas que configurar, sin perder trazabilidad: cada comando queda en el transcript y en la bitácora.
