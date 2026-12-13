# Task Manager

Gestor de tareas con inicio de sesión Google, paginación por cursor y API REST
(con un endpoint GraphQL adicional).
El frontend está construido con Next.js/React, el gateway con Fastify/Node y el
servicio de dominio con Go. Firestore es la base de datos; Firebase Hosting y
Cloud Run alojan la aplicación.

## Estado del despliegue

Proyecto: `dotted-wind-332118` · Región: `southamerica-east1`

| Componente | URL |
|---|---|
| Frontend | <https://dotted-wind-332118.web.app> |
| Gateway | <https://task-manager-gateway-nccnu3pt6a-rj.a.run.app> |
| Servicio Go | Privado; accesible únicamente desde el gateway |

El frontend, gateway y servicio Go están desplegados y verificados en producción
(revisiones `task-manager-go-00005-t7g` y `task-manager-gateway-00005-d64`).
Firestore Native, sus reglas e índices también están creados. El proveedor Google
está habilitado en Firebase Authentication y la prueba real de inicio de sesión
desde el navegador quedó completada.

La grabación de la sesión y su índice por minuto están en
[`video/README.md`](video/README.md).

## Funcionalidades

- Autenticación de usuarios con Firebase Authentication y Google.
- Lista privada de tareas con cursor opaco y scroll infinito.
- Crear, completar y eliminar tareas.
- Identificador ULID generado por el backend; título, descripción, estado y
  fechas UTC.
- Fecha y hora presentadas en español (`dd-mmm-yy`, `hh:mm`).
- Errores de API en formato `application/problem+json` (RFC 9457).

## Arquitectura

```text
Navegador
  └─ Next.js export estático ── Firebase Hosting
       └─ Bearer Firebase ID token
            └─ Fastify API Gateway ── Cloud Run público
                 └─ Google ID token de servicio
                      └─ Go/chi ── Cloud Run privado
                           └─ Firestore Native
```

El cliente web no accede directamente a Firestore. Las reglas de Firestore
deniegan lecturas y escrituras desde clientes; el servicio Go usa la identidad
de servicio de Cloud Run.

### Rutas REST

El contrato completo está en [`oas/openapi.yaml`](oas/openapi.yaml).

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/health` (`/healthz` en local) | Estado del servicio. Cloud Run reserva `/healthz` en `*.run.app` |
| `GET` | `/api/v1/me` | Perfil autenticado |
| `GET` | `/api/v1/tasks?limit=10&cursor=` | Listar una página |
| `POST` | `/api/v1/tasks` | Crear una tarea |
| `GET` | `/api/v1/tasks/stats` | Totales del usuario: `total`, `pending`, `completed` (conteos COUNT de Firestore, independientes de la página cargada) |
| `GET` | `/api/v1/tasks/{id}` | Consultar una tarea |
| `PATCH` | `/api/v1/tasks/{id}` | Editar título o descripción |
| `POST` | `/api/v1/tasks/{id}/complete` | Completar (idempotente) |
| `DELETE` | `/api/v1/tasks/{id}` | Eliminar |
| `POST` | `/graphql` | Bonus N8: `me`, `tasks`, `task` sobre la misma fachada |

Las rutas `/api/v1/*` requieren `Authorization: Bearer <Firebase ID token>`.
La paginación se ejecuta en el backend; `hasMore` y `nextCursor` determinan
si se solicita otra página.

### GraphQL (bonus N8)

`POST /graphql` expone el mismo dominio que REST mediante
[Mercurius](https://mercurius.dev/). Usa la misma autenticación, rate limit y
`TaskFacade`, y valida los argumentos con las reglas OAS de `listTasks` y
`getTask`, así que no puede desviarse del contrato.

```graphql
query {
  me {
    name
    email
  }
  tasks(limit: 10, cursor: null) {
    items {
      id
      title
      status
      createdAt
    }
    nextCursor
    hasMore
  }
}
```

```bash
curl -sS https://task-manager-gateway-nccnu3pt6a-rj.a.run.app/graphql \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query":"{ tasks(limit: 3) { items { id title status } hasMore } }"}'
```

Los errores de resolución viajan en el sobre GraphQL (HTTP 200 con `errors`) y
llevan `extensions.status`, `extensions.title` y `extensions.errors` con el
mismo formato RFC 9457. Sin token, el transporte responde igual que REST:
`401 application/problem+json`.


## Requisitos para desarrollo local

- Node.js 26 y npm.
- Go 1.27.
- Java 21 o superior para el emulador de Firestore.
- Firebase CLI (`npm install -g firebase-tools`).
- Opcional para despliegue: Google Cloud CLI (`gcloud`) y acceso al proyecto.

### Configurar Firebase Authentication

1. En Google Auth Platform crea un cliente OAuth de tipo **Web application**.
   Añade esta URI de redirección:

   ```text
   https://dotted-wind-332118.firebaseapp.com/__/auth/handler
   ```

2. En Firebase Console, habilita **Authentication → Sign-in method → Google**,
   configura el correo de asistencia y guarda el Client ID y Client Secret.
3. Confirma que `dotted-wind-332118.web.app` y
   `dotted-wind-332118.firebaseapp.com` estén en los dominios autorizados.

El Client Secret es confidencial: no lo copies al frontend, al repositorio ni a
un archivo `.env` versionado. La configuración `NEXT_PUBLIC_FIREBASE_*` es
configuración web pública; la API key debe tener restricciones adecuadas en
Google Cloud.

### Levantar servicios locales

En una terminal, inicia y carga el emulador de Firestore:

```bash
./scripts-db/setup.sh --emulator
```

En otra terminal, ejecuta el servicio Go conectado al emulador:

```bash
cd sources/service-go
FIRESTORE_EMULATOR_HOST=localhost:8088 \
FIRESTORE_PROJECT_ID=dotted-wind-332118 \
go run ./cmd/server
```

En otra terminal, configura y ejecuta el gateway:

```bash
cd sources/gateway
cp .env.example .env
# Edita .env y cambia AUTH_MODE=firebase por AUTH_MODE=dev.
npm ci
npm run dev
```

En otra terminal, configura el frontend:

```bash
cd sources/frontend
cp .env.example .env.local
# En .env.local configura NEXT_PUBLIC_DEV_TOKEN=local-dev-token
# solo para desarrollo con AUTH_MODE=dev; no uses ese modo en producción.
npm ci
npm run dev
```

Completa `NEXT_PUBLIC_FIREBASE_*` en `.env.local` con la configuración web
pública del proyecto Firebase. Para desarrollo con el gateway en `AUTH_MODE=dev`,
se puede usar `NEXT_PUBLIC_DEV_TOKEN=local-dev-token`; es un valor ficticio
exclusivamente local. El gateway rechaza el modo `dev` con
`NODE_ENV=production`.

URLs locales: frontend `http://localhost:3000`, gateway
`http://localhost:8081`, servicio Go `http://localhost:8080` y emulador Firestore
`localhost:8088`.

Para correr la verificación E2E aislada (servicio Go en memoria y gateway local):

```bash
./ia/tools/e2e-local.sh
```

## Pruebas y validaciones

```bash
# Servicio Go
cd sources/service-go
go fmt ./...
go vet ./...
go test ./...

# Gateway
cd ../gateway
npm ci
npm run typecheck
npm test

# Frontend
cd ../frontend
npm ci
npm run typecheck
npm test
npm run build

# Contrato OpenAPI
cd ../../..
npx --yes @stoplight/spectral-cli lint \
  oas/openapi.yaml --ruleset oas/.spectral.yaml

# Reglas, seed y pruebas contra Firestore Emulator
./scripts-db/setup.sh --emulator --check
```

El emulador requiere Java 21+. La opción `--check` inicia el emulador, carga el
seed y ejecuta la prueba E2E antes de finalizar.

### Colecciones Postman y SoapUI

[`oas/postman/`](oas/postman/) y [`oas/soapui/`](oas/soapui/) cubren las 10
operaciones REST con el mismo flujo. En local no requieren token; contra
producción, la carpeta `Public` corre sin sesión y la corrida completa es
opcional (requiere un Firebase ID token). Los comandos y los reportes están en
[`oas/README.md`](oas/README.md).

## Despliegue

Los archivos de despliegue están en [`sources/deploy/`](sources/deploy/README.md). El flujo
automatizado requiere autenticación con `gcloud` y Firebase CLI, permisos para
Cloud Build, Cloud Run, Firestore, Artifact Registry e IAM, además de las
variables `NEXT_PUBLIC_FIREBASE_*`.

```bash
gcloud auth login
gcloud auth application-default login
firebase login
```

`sources/deploy/deploy.sh` configura `INTERNAL_AUTH_AUDIENCE` con la URL del
servicio Go e `INTERNAL_AUTH_ALLOWED_EMAILS` con la cuenta de servicio del
gateway. También fija `TRUST_PROXY=1` en el gateway. Los servicios están
desplegados con estas variables; sus revisiones actuales son `task-manager-go-00005-t7g`
y `task-manager-gateway-00005-d64`.

El despliegue crea Firestore en la ubicación seleccionada, si todavía no existe.
La ubicación de una base Firestore no se puede cambiar después de crearla.
Consulta [`sources/deploy/README.md`](sources/deploy/README.md) antes de crear recursos o
modificar permisos IAM.

## Configuración y seguridad

- Los archivos `.env.example` son plantillas; copia los valores locales a
  `.env`, `.env.local` y mantén esos archivos fuera de Git.
- No guardes credenciales de cuenta de servicio, OAuth Client Secret, tokens
  ni claves privadas en el repositorio.
- `local-dev-token` es una credencial ficticia para pruebas/desarrollo local;
  nunca la configures en Hosting o Cloud Run.
- El gateway valida Firebase ID tokens y limita CORS a los orígenes configurados.
- Cloud Run Go es privado y valida el token de servicio del gateway.
- Las reglas de Firestore deniegan el acceso directo del navegador.

## Estructura

```text
sources/frontend/       Next.js, React, Tailwind, Firebase Auth
sources/gateway/        Fastify, autenticación, REST + GraphQL, validación OAS
sources/service-go/     Servicio Go, dominio, repositorio Firestore y tests
oas/                    Contrato OpenAPI y reglas Spectral
scripts-db/             Reglas, índices, seed y emulador
ia/                     Evidencia BMad, SDD, prompts y herramientas
sources/docs/           Patrones de diseño
sources/deploy/         Despliegue Cloud Build, Cloud Run y Firebase
video/                  Evidencia de video
```

En la raíz quedan además `firebase.json` y `.firebaserc`. La CLI de Firebase los
busca en el directorio desde el que se ejecuta. Si se movieran, habría que pasar
`--config` a cada comando del despliegue, de `setup.sh` y de los emuladores.

## Patrones de diseño

Los patrones están marcados en el código con `PATTERN:` y registrados en
[`sources/docs/patterns.md`](sources/docs/patterns.md). Incluyen Repository y
Strategy en Go; Adapter, Facade, Factory y Chain of Responsibility en el
gateway (GraphQL reutiliza la misma Facade y la Strategy de validación OAS); y
Adapter, Facade, Observer y Strategy en el frontend.
