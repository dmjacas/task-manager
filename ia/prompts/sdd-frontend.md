# Prompts SDD — Front-end

Prompts que guiaron el front-end con Spec-Driven Development. Se copian textualmente de la [bitácora de la sesión](./bitacora-sesion-plan-frontend.md), donde está el resultado completo de cada uno.

Flujo SDD aplicado: **constitución → spec → plan → tasks → código → verificación → actualización de la spec**. Los artefactos están en [`ia/sdd/`](../sdd/).

## SDD-1. Generar spec, plan, tasks y código (bitácora #3, 14:29)
> analiza el plan @task-manager.md  e implementa la parte del front en nextjs con reactjs

Claude escribió primero `constitution.md`, `spec.md` (FE-1…FE-7), `plan.md` y `tasks.md` (T1…T12), y después generó `sources/frontend` desde esas especificaciones.

## SDD-2. Resolver el conflicto entre sesiones (bitácora #4, 14:35)
Respuesta del usuario a la pregunta del agente sobre otra sesión que había sobrescrito la configuración:
> Adopto su config

Se adoptó Tailwind 3 y la estructura de la otra sesión. La spec quedó con desviaciones, que se registran en SDD-5.

## SDD-3. Completar la Fase 4 (bitácora #5, 14:38)
> continua solo con ### Fase 4 — Front con SDD

Corrección guiada por la spec FE-7: la fecha usa una tabla fija de meses porque `Intl` devuelve `sept` y eso no cumple `dd-mmm-yy`.

## SDD-4. Build, tests y E2E (bitácora #9, 14:54)
> Frontend: arreglar la prueba y el typecheck de date-strategy.test.ts; ahora fallan por desacuerdo entre la firma actual del formatter y la prueba. Falta verificar next build y completar la prueba E2E.

## SDD-5. Alinear la spec con el código (bitácora #28)
> paso 4

Este prompt ejecutó el paso 4 del plan ("actualizar `ia/sdd/` al código real"). Se hicieron tres cambios:
- `spec.md`, `plan.md` y `tasks.md` pasaron a la v2, cada uno con una tabla de cambios respecto a la v1: sin `lib/config.ts`, sin `use-tasks.ts`, sin modo demo, store Observer y Toast, FE-2 sin `/me` y FE-6 sin confirmación.
- La constitución se actualizó a Tailwind 3 y a la regla real de configuración.
- Se borró el `vitest.config.mts` duplicado. Los tests siguen en 30/30.
