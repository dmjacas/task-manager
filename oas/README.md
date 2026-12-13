# OAS y colecciones de prueba

| Archivo | Qué es |
|---|---|
| `openapi.yaml` | Contrato OpenAPI 3.1, la fuente de verdad del gateway (validación con Ajv) |
| `postman/task-manager.postman_collection.json` | Colección Postman v2.1 con tests (`pm.test`) por operación |
| `postman/local.postman_environment.json` / `prod.postman_environment.json` | Entornos: `baseUrl`, `token`, `env` |
| `soapui/task-manager-soapui-project.xml` | Proyecto SoapUI 5.x (servicio REST + test suite con aserciones Groovy) |
| `postman/build-collection.mjs`, `soapui/build-project.mjs` | Generadores: `node oas/postman/build-collection.mjs` y `node oas/soapui/build-project.mjs` |

Ambas suites cubren las 10 operaciones REST del OAS con el mismo flujo, en tres grupos:

- **Public** (sin token): `GET /health` → 200, `/api/v1/tasks` sin token o con token inválido → 401 problem+json. Postman además verifica que `local-dev-token` se rechaza en prod.
- **Tasks lifecycle**: `/me`, crear (201 + `Location`), totales (`/tasks/stats`), get, patch, listar con `limit=1` y cursor, completar dos veces (idempotente, mismo `completedAt`), borrar (204) y 404 posterior. Postman crea además una tarea previa para que la página 2 por cursor tenga contenido. Todo lo que se crea se borra, así que no deja datos.
- **Validation**: 422 problem+json por título vacío, título de más de 120 caracteres, campo desconocido, `limit=51` e id que no es ULID.

## Ejecutar

Local (Go con repo en memoria + gateway con `AUTH_MODE=dev`, como en `ia/tools/e2e-local.sh`, en los puertos 18080/18081):

```bash
npx newman run oas/postman/task-manager.postman_collection.json -e oas/postman/local.postman_environment.json
```

Producción, sin sesión. Solo corre la carpeta `Public`, que no necesita token:

```bash
npx newman run oas/postman/task-manager.postman_collection.json -e oas/postman/prod.postman_environment.json --folder Public
```

SoapUI: *File → Import Project*, o por línea de comandos:

```bash
testrunner.sh -s"Task Manager" -c"Public" -PbaseUrl=https://task-manager-gateway-nccnu3pt6a-rj.a.run.app -j -f oas/soapui/reports oas/soapui/task-manager-soapui-project.xml
```

### Corrida completa en producción (opcional)

Las suites completas contra producción son **opcionales**: el flujo autenticado
ya se cubre en local (newman y SoapUI) y en el E2E. Para ejecutarlas solo hace
falta un Firebase ID token de una sesión real; no se guarda en el repo.

1. Abrir <https://dotted-wind-332118.web.app>, iniciar sesión con Google y abrir
   DevTools → **Network**.
2. En cualquier llamada a `/api/v1/*`, copiar el header
   `Authorization: Bearer <ID token>` y quedarse solo con el token.
3. Exportarlo en la sesión de shell (caduca en ~1 h) y correr los reportes:

```bash
export TOKEN="<ID token>"

npx newman run oas/postman/task-manager.postman_collection.json \
  -e oas/postman/prod.postman_environment.json \
  --env-var token="$TOKEN" \
  --reporters cli,junit \
  --reporter-junit-export oas/postman/reports/prod-full.xml

testrunner.sh -s"Task Manager" \
  -PbaseUrl=https://task-manager-gateway-nccnu3pt6a-rj.a.run.app \
  -Ptoken="$TOKEN" -j -f oas/soapui/reports \
  oas/soapui/task-manager-soapui-project.xml
```

Ambas suites crean sus propias tareas y las borran al final, así que se pueden
correr contra el Firestore de producción sin seed y sin dejar datos.

## Última ejecución

| Suite | Entorno | Resultado | Reporte |
|---|---|---|---|
| Postman (newman 6) | local, repo en memoria | 22/22 requests, 52/52 aserciones (con `/tasks/stats`) | `postman/reports/local.xml` |
| Postman (newman 6) | prod, `--folder Public` | 4/4 requests, 8/8 aserciones | `postman/reports/prod-public.xml` |
| Postman completa | prod con token | opcional; ver *Corrida completa en producción* | — |
| SoapUI 5.7.2 (`testrunner`, Java 21) | local, repo en memoria | 3/3 casos, 20 pasos, 79/79 aserciones | `soapui/reports/TEST-Task_Manager-local.xml` |
| SoapUI 5.7.2 | prod, caso `Public` | 3 pasos, 10/10 aserciones | `soapui/reports/TEST-Task_Manager-prod-public.xml` |

### Notas de SoapUI

- Solo usa aserciones nativas (HTTP status, JsonPath Match / Existence, Simple Contains) y Property Transfer con JSONPath. El Groovy de SoapUI 5.7.2 no compila scripts sobre Java 21 (`Unsupported class file major version 65`), así que el proyecto no tiene `GroovyScriptAssertion`.
- SoapUI siempre envía `Content-Type: application/json` en POST y DELETE. Fastify responde 400 a un cuerpo JSON vacío, así que `complete` y `delete` envían `{}`, que el gateway ignora.
- Para correr un solo caso: `testrunner.sh -s"Task Manager" -c"Public" -PbaseUrl=<url> …`.
