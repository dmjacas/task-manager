# Skills

Skills de agente disponibles o usadas durante el examen. No contienen secretos.

## Skills instaladas en el proyecto (front-end)

Se instalaron a las 14:32 en `sources/frontend/.agents/skills/` con el registro *autoskills*. Las versiones exactas están fijadas por hash en [`sources/frontend/skills-lock.json`](../../sources/frontend/skills-lock.json). Las lee el agente que trabaja en `sources/frontend`, junto con [`AGENTS.md`](../../sources/frontend/AGENTS.md). Las instaló la otra sesión de agente; los transcripts de Claude Code no muestran que Claude las cargara.

| Skill | Origen | Para qué sirve en este proyecto |
|---|---|---|
| [`react-best-practices`](../../sources/frontend/.agents/skills/react-best-practices/SKILL.md) | `vercel-labs/agent-skills` | Reglas de rendimiento de React/Next: efectos, suscripciones, carga diferida y render condicional |
| [`accessibility`](../../sources/frontend/.agents/skills/accessibility/SKILL.md) | `addyosmani/web-quality-skills` | WCAG y patrones accesibles: `aria-label` en botones de icono, `role="status"` en toasts, foco y contraste |
| [`tailwind-css-patterns`](../../sources/frontend/.agents/skills/tailwind-css-patterns/SKILL.md) | `giuseppe-trisciuoglio/developer-kit` | Patrones de Tailwind para el layout, los estados y las animaciones |
| [`vitest`](../../sources/frontend/.agents/skills/vitest/SKILL.md) | `antfu/skills` | Convenciones de Vitest para los 7 archivos de `sources/frontend/test` |
| [`seo`](../../sources/frontend/.agents/skills/seo/SKILL.md) | `addyosmani/web-quality-skills` | Metadatos básicos del export estático |

## Capacidades de Claude Code usadas como skills

Según los transcripts de las sesiones de Claude Code (Claude Opus 5.5) en este proyecto, no se invocó ninguna skill empaquetada (`Skill`). Sí se usaron estas capacidades:

| Capacidad | Uso | Evidencia |
|---|---|---|
| **Plan mode** | Mejorar el plan v1 → v2 contra el PDF del examen, con aprobación del usuario | [bitácora](../prompts/bitacora-sesion-plan-frontend.md), sección "Claude", C1 |
| **Subagentes** | 4 subagentes BMad (PM, Architect, SM, Dev) | [`ia/prompts/bmad-agentes.md`](../prompts/bmad-agentes.md), [`ia/agents/`](../agents/) |
| **Memoria persistente** | Regla "registrar cada prompt en la bitácora" entre sesiones | [bitácora](../prompts/bitacora-sesion-plan-frontend.md), sección "Claude" |
