# Plan técnico — Front-end

## Stack
Next.js 16 (App Router, `output: 'export'`), React 19, TypeScript, Tailwind CSS 4, font-awesome 7, Firebase Auth (Google), TanStack Query 5, Vitest.

## Componentes y módulos

| Archivo | Responsabilidad | Spec |
|---|---|---|
| `lib/config.ts` | Lee `NEXT_PUBLIC_*` y expone la config tipada | Constitución §7 |
| `lib/firebase.ts` | Inicializa Firebase App/Auth una sola vez | FE-1 |
| `lib/auth/auth-context.tsx` | **Observer**: suscripción a `onAuthStateChanged`, expone `user`, `signIn`, `signOut`, `getToken` | FE-1 |
| `lib/api/task-adapter.ts` | **Adapter**: `TaskDto` → `Task` (fechas `Date`, `completed: boolean`) | FE-7 |
| `lib/api/task-api-client.ts` | **Facade**: fetch + Bearer token + reintento 401 + problem+json → `ApiError` | FE-3..6 |
| `lib/format/task-date.ts` | **Strategy** de formato `dd-mmm-yy` / `hh:mm` | FE-7 |
| `lib/hooks/use-tasks.ts` | `useInfiniteQuery` + mutaciones optimistas | FE-3..6 |
| `components/AuthGuard.tsx` | Redirige a `/login` si no hay sesión | FE-1 |
| `components/AppHeader.tsx` | Avatar, nombre, correo, logout | FE-2 |
| `components/TaskForm.tsx` | Crear tarea | FE-4 |
| `components/TaskList.tsx` | Lista + skeletons + estados vacío/error | FE-3 |
| `components/TaskItem.tsx` | Presentacional: una tarea | FE-5..7 |
| `components/InfiniteSentinel.tsx` | `IntersectionObserver` que pide la siguiente página | FE-3 |
| `app/(public)/login/page.tsx` | Pantalla de login | FE-1 |
| `app/(app)/tasks/page.tsx` | **Container**: conecta hooks y componentes | FE-3..6 |

## Modo demo local
`NEXT_PUBLIC_DEMO_MODE=true` reemplaza Firebase y el gateway por implementaciones en memoria (Strategy) para que el front se pueda revisar sin back-end. Está desactivado por defecto y nunca se usa en producción.
