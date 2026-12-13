# Tasks — Front-end (generadas desde plan.md v2)

- [x] T1 Scaffold de Next.js 16 + TS + Tailwind 3 + font-awesome + Vitest, con `output: 'export'`.
- [x] T2 `.env.example` con las variables `NEXT_PUBLIC_*`.
- [x] T3 `lib/format/date-strategy.ts` y su test (FE-7).
- [x] T4 `lib/types/task.ts`, `lib/api/task-adapter.ts` y su test (FE-7).
- [x] T5 `lib/api/task-api-client.ts` y su test con MSW (reintento ante 401, problem+json).
- [x] T6 `lib/firebase.ts` y `lib/auth/auth-context.tsx` (FE-1).
- [x] T7 `lib/store/task-store.ts` y su test (toasts y tareas ocupadas).
- [x] T8 Componentes: AuthGuard, AppHeader, TaskForm, TaskItem, TaskList, InfiniteSentinel y Toast, con tests de TaskForm, TaskItem e InfiniteSentinel.
- [x] T9 Páginas `/`, `/login` y `/tasks` y sus layouts. El container usa `useInfiniteQuery` y mutaciones optimistas (FE-3…6).
- [x] T10 Animaciones en `tailwind.config.ts` y `globals.css`.
- [x] T11 Modo de desarrollo local con `NEXT_PUBLIC_DEV_TOKEN` (reemplaza el modo demo de la v1).
- [x] T12 `npm run build` (export estático) y `npm test` en verde (30/30).
- [x] T13 Quitar el `vitest.config.mts` duplicado; queda solo `vitest.config.ts`.
- [x] T14 Probar la UI en el navegador contra producción (SSO real, 3 páginas de scroll). Completada el 13-dic-26 a las 16:23, confirmada por el usuario.
