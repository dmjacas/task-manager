# Constitución SDD — Front-end Task Manager

Principios no negociables que gobiernan toda generación de código del front-end.

1. **100% IA, spec primero.** Ningún archivo de `sources/frontend` se escribe sin una entrada previa en `spec.md` → `plan.md` → `tasks.md`. Las correcciones se piden por prompt y se registran en `ia/prompts/sdd-*.md`.
2. **Contrato manda.** El único contrato con el back-end es `oas/openapi.yaml`. El front no habla con Firestore.
3. **Sin usuarios anónimos.** Toda ruta bajo `(app)` exige sesión de Google; el gateway devuelve 401 como segunda línea.
4. **Paginación del servidor.** El front nunca pagina en memoria: pide la siguiente página con `nextCursor` mientras `hasMore` sea `true`.
5. **Simplicidad.** React 19 + Next.js (export estático), TanStack Query para el estado del servidor, Tailwind 4 y font-awesome. Sin librerías extra de estado.
6. **Patrones visibles.** Cada patrón se marca con `// PATTERN: <nombre> — <razón>`.
7. **Configuración separada.** Todo valor de entorno vive en `.env.*` y se lee solo desde `lib/config.ts`.
8. **Probado.** Formatter de fecha, adapter y cliente API tienen tests con Vitest.
