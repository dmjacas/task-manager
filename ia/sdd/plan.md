# Plan técnico — Front-end

> Versión 2 (13-dic-26). Alineada con el código de `sources/frontend`.

## Stack
Next.js 16 (App Router, `output: 'export'`), React 19, TypeScript, Tailwind CSS 3, font-awesome 7, Firebase Auth (Google), TanStack Query 5, Vitest + Testing Library + MSW.

## Componentes y módulos

| Archivo | Responsabilidad | Patrón | Spec |
|---|---|---|---|
| `lib/firebase.ts` | Inicializa Firebase App y Auth una sola vez y conecta los emuladores si `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` | — | FE-1 |
| `lib/auth/auth-context.tsx` | Se suscribe a `onAuthStateChanged` y expone `user`, `signInWithGoogle`, `signOut` y `getToken` | **Observer** | FE-1, FE-2 |
| `lib/types/task.ts` | Tipos de dominio (`Task` con `Date`) y DTO de transporte | — | FE-7 |
| `lib/api/task-adapter.ts` | Convierte `TaskDTO` en `Task` y valida el contrato (`ContractError`) | **Adapter** | FE-7 |
| `lib/api/task-api-client.ts` | `list`, `create`, `complete`, `remove` y `me`: Bearer token, reintento ante 401, timeout de 15 s y problem+json → `ApiError` | **Facade** | FE-3…6 |
| `lib/format/date-strategy.ts` | Formatos `dd-mmm-yy`, `hh:mm` y fecha larga en la zona configurada | **Strategy** | FE-7 |
| `lib/store/task-store.ts` | Store externo con las tareas ocupadas y el toast, leído con `useSyncExternalStore` | **Observer** | FE-4…6 |
| `components/AuthGuard.tsx` | Redirige a `/login` si no hay sesión | — | FE-1 |
| `components/AppHeader.tsx` | Avatar o iniciales, nombre, correo y botón de cerrar sesión | — | FE-2 |
| `components/TaskForm.tsx` | Crear tarea con contadores de caracteres | — | FE-4 |
| `components/TaskList.tsx` | Lista, skeletons y estado vacío | — | FE-3 |
| `components/TaskItem.tsx` | Muestra una tarea; solo recibe datos y callbacks | **Presentational** | FE-5…7 |
| `components/InfiniteSentinel.tsx` | `IntersectionObserver` que pide la siguiente página, más un botón manual como alternativa accesible | **Strategy** (capacidad del navegador) | FE-3 |
| `components/Toast.tsx` | Muestra el aviso del store | — | FE-4…6 |
| `app/(public)/login/page.tsx` | Pantalla de login | — | FE-1 |
| `app/(app)/layout.tsx` | Envuelve las rutas privadas con `AuthGuard` y `AppHeader` | — | FE-1, FE-2 |
| `app/(app)/tasks/page.tsx` | **Container**: `useInfiniteQuery` y mutaciones optimistas; conecta el cliente API con los componentes | Container | FE-3…6 |
| `app/providers.tsx` | `QueryClientProvider` y `AuthProvider` | — | — |

## Configuración (`.env.example`)
`NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_FIREBASE_*`, `NEXT_PUBLIC_USE_FIREBASE_EMULATORS`, `NEXT_PUBLIC_DEV_TOKEN` y `NEXT_PUBLIC_TIME_ZONE`.

## Modo de desarrollo local
Con `NEXT_PUBLIC_DEV_TOKEN` definido, el `AuthProvider` usa un usuario local y envía ese token, que el gateway solo acepta con `AUTH_MODE=dev`. Así el front se prueba contra el gateway y el servicio Go locales sin Google. En producción, `deploy.sh` compila con `NEXT_PUBLIC_DEV_TOKEN=` vacío.

> En la v1 el plan preveía un modo demo en memoria (`NEXT_PUBLIC_DEMO_MODE`). Se descartó a favor del token de desarrollo, que ejercita el back-end real. Tampoco se crearon `lib/config.ts` ni `lib/hooks/use-tasks.ts`: la configuración se lee en cada módulo y las consultas viven en el container.

## Pruebas (`test/`, 7 archivos, 30 tests)
`date-strategy`, `task-adapter`, `task-api-client` (MSW: 401 con reintento, problem+json, 204), `task-store`, `task-form`, `task-item` e `infinite-sentinel`.
