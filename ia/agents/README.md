# Agentes BMad del back-end

Definiciones de los roles del BMad Method que se usaron para el back-end (servicio Go + gateway Node).
Cada agente se ejecutó como subagente de Claude Code: el orquestador le pasó como prompt "lee `ia/agents/<rol>.md` y actúa como ese agente" más la tarea concreta. Los prompts exactos están en [`ia/prompts/bmad-agentes.md`](../prompts/bmad-agentes.md).

| Orden | Agente | Entrada | Salida |
|---|---|---|---|
| 1 | [PM](pm.md) | Enunciado del examen, `oas/openapi.yaml` | `ia/bmad/prd.md` |
| 2 | [Architect](architect.md) | PRD, código de `sources/service-go` y `sources/gateway` | `ia/bmad/architecture.md` |
| 3 | [SM](sm.md) | PRD + arquitectura | `ia/bmad/stories/*.md` |
| 4 | [Dev](dev.md) | Cada story + código | sección *Dev Agent Record* de cada story, con tests ejecutados |
| 5 | [QA](qa.md) | Story + código + tests | sección *QA Results* y `ia/bmad/qa-gate.md` |

> Contexto honesto: el código del back-end se escribió antes de formalizar BMad. Por eso PM, Architect y SM documentan el sistema real (no uno ideal), y Dev y QA verifican cada story contra el código y los tests, en lugar de generar código nuevo desde cero. Lo que QA encuentra se corrige y queda registrado.
