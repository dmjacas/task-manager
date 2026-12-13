# Patrones de diseño (N9 / NFR-10)

Cada patrón está marcado en el código con un comentario `PATTERN:`; para listarlos: `grep -rn "PATTERN:" sources/service-go sources/gateway --include=*.go --include=*.ts`.

| Capa | Patrón | `archivo:línea` | Por qué |
|---|---|---|---|
| Go · repositorio | Repository (puerto) | `sources/service-go/internal/repository/task_repository.go:18` | Dominio y handlers no conocen Firestore; los tests usan el adaptador en memoria |
| Go · repositorio | Repository (adaptador Firestore) | `sources/service-go/internal/repository/firestore_task_repository.go:18` | Detalles de Firestore (códigos gRPC, transacciones) en un solo archivo |
| Go · repositorio | Repository (adaptador memoria) | `sources/service-go/internal/repository/memory_task_repository.go:15` | Tests y E2E sin emulador (`USE_MEMORY_REPO=true`) |
| Go · paginación | Strategy | `sources/service-go/internal/pagination/cursor_strategy.go:24` | Cursor opaco: keyset se puede cambiar sin tocar el contrato |
| Go · repositorio | Strategy (consumidor) | `sources/service-go/internal/repository/firestore_task_repository.go:19` | El repositorio delega la codificación del cursor |
| Go · transporte | Chain of Responsibility | `sources/service-go/internal/handler/router.go:14` | RequestID → AccessLog → Recover → InternalAuth → Identity como eslabones ordenados |
| Go · transporte | Chain of Responsibility (eslabón) | `sources/service-go/internal/middleware/middleware.go:86` | Token de servicio gateway→Go como eslabón independiente |
| Gateway · auth | Chain of Responsibility | `sources/gateway/src/auth/auth-hook.ts:6` | Hook `preHandler` componible delante de cualquier ruta |
| Gateway · auth | Adapter | `sources/gateway/src/auth/token-verifier.ts:6` | `DecodedIdToken` de Firebase → `UserIdentity` |
| Gateway · cliente | Adapter | `sources/gateway/src/clients/go-task-client.ts:16` (puerto en `src/types.ts:50`) | Contrato público → interno (cabeceras, token de servicio, errores) |
| Gateway · servicio | Facade | `sources/gateway/src/services/task-facade.ts:9` | Una sola API para las rutas; caché acotada de `/me` |
| Gateway · composición | Factory + DI | `sources/gateway/src/factory/app-factory.ts:37` | Raíz de composición única; los tests inyectan verificador y servicio falsos |
| Gateway · handlers | Factory | `sources/gateway/src/factory/handler-factory.ts:15` | Handlers construidos con sus dependencias, sin singletons |
| Gateway · validación | Strategy | `sources/gateway/src/validation/oas-validator.ts:105` | La validación sale de `oas/openapi.yaml` (fuente única del contrato) |
| Gateway · GraphQL | Facade (segundo transporte) | `sources/gateway/src/graphql/resolvers.ts:19` | Los resolvers delegan en `TaskFacade` y reutilizan las reglas OAS de `listTasks`/`getTask` |
