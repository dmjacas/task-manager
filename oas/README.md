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

Producción. Sin sesión solo corre la carpeta `Public`; con un Firebase ID token (tras el login en Hosting, el header `Authorization` de cualquier llamada a `/api/v1` en la pestaña Network), la colección completa:

```bash
npx newman run oas/postman/task-manager.postman_collection.json -e oas/postman/prod.postman_environment.json --folder Public
npx newman run oas/postman/task-manager.postman_collection.json -e oas/postman/prod.postman_environment.json --env-var token=<ID token>
```

SoapUI: *File → Import Project*, o por línea de comandos:

```bash
testrunner.sh -s"Task Manager" -PbaseUrl=https://task-manager-gateway-nccnu3pt6a-rj.a.run.app -Ptoken=<ID token> -j -f reports oas/soapui/task-manager-soapui-project.xml
```

## Última ejecución

| Suite | Entorno | Resultado | Reporte |
|---|---|---|---|
| Postman (newman 6) | local, repo en memoria | 21/21 requests, 48/48 aserciones | `postman/reports/local.xml` |
| Postman (newman 6) | prod, `--folder Public` | 4/4 requests, 8/8 aserciones | `postman/reports/prod-public.xml` |
| Postman completa | prod con token | pendiente (requiere un Firebase ID token) | — |
| SoapUI 5.7.2 | local | pendiente | `soapui/reports/` |
