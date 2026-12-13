# Prompts OAS — VibeCoding

El contrato [`oas/openapi.yaml`](../../oas/openapi.yaml) (OpenAPI 3.1) se generó y se refinó conversando con el agente, en un ciclo de VibeCoding: **prompt → YAML → lint con Spectral → corrección por prompt**.

## OAS-1. Generación inicial del contrato
Lo generó la otra sesión de agente a partir de este prompt, copiado textualmente de [`prompts-del-usuario.md`](./prompts-del-usuario.md) #1:
> inicia la implementacion del plan @task-manager.md

El plan (`ia/task-manager.md` §2, "Contrato REST mínimo") fijaba los endpoints, la paginación por cursor (`limit`, `cursor`, `nextCursor`, `hasMore`), los errores RFC 9457 y el esquema `firebaseAuth`. El agente lo convirtió en el YAML. El texto detallado que usó el agente no quedó registrado; el plan adjunto es la especificación de entrada.

## OAS-2. Reglas de calidad (Spectral)
[`oas/.spectral.yaml`](../../oas/.spectral.yaml) extiende `spectral:oas`. La validación se ejecuta así:

```bash
npx --yes @stoplight/spectral-cli lint oas/openapi.yaml --ruleset oas/.spectral.yaml
```

El gateway usa el mismo YAML en tiempo de ejecución para validar las peticiones (`sources/gateway/src/validation/oas-validator.ts`). Así, el contrato y la validación no pueden divergir.

## OAS-3. Completar las descripciones (bitácora #28)
> paso 4

El paso 4 del plan pedía añadir las `description` que faltaban en el OAS. Spectral daba 6 warnings `operation-description` (`getHealth`, `getMe`, `getTask`, `updateTask`, `deleteTask` y `completeTask`). Se redactaron a partir del comportamiento real del código:
- 404 para tareas ajenas;
- `Complete` idempotente que conserva `completedAt` (`internal/domain/task.go`);
- 422 ante campos desconocidos.

Resultado: Spectral con 0 errores y 0 warnings, y el gateway con 32/32 tests.
