# Artefactos de despliegue en Google Cloud y Firebase

Configuración para desplegar el proyecto actual en el proyecto Firebase/GCP
`dotted-wind-332118`, región `southamerica-east1`. Los scripts no contienen
claves privadas ni credenciales; el acceso se obtiene con `gcloud auth login`
y `firebase login`.

## Archivos

- `firebase.json`, `.firebaserc` (en la raíz del repositorio, donde los busca la
  CLI de Firebase): Firebase Hosting, emuladores, reglas e índices.
- `scripts-db/firestore.rules`: deniega todo acceso directo del navegador.
- `scripts-db/firestore.indexes.json`: índice requerido por la consulta paginada.
- `sources/deploy/deploy.sh`: crea Artifact Registry y cuentas de servicio si faltan,
  construye imágenes, despliega Cloud Run y publica Hosting/Firestore.

## Preparación

1. Autenticar las herramientas:

   ```bash
   gcloud auth login
   gcloud auth application-default login
   firebase login
   ```

2. Habilitar Google Authentication en Firebase Console y configurar la pantalla
   de consentimiento OAuth. Registrar el dominio del Hosting como dominio
   autorizado.

3. Crear/seleccionar una aplicación web en Firebase y exportar su configuración
   pública (no es una llave privada):

   ```bash
   export PROJECT_ID=dotted-wind-332118
   export REGION=southamerica-east1
   export FIREBASE_HOSTING_SITE=dotted-wind-332118
   export NEXT_PUBLIC_FIREBASE_API_KEY='valor-de-la-configuracion-web'
   export NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN='dotted-wind-332118.firebaseapp.com'
   export NEXT_PUBLIC_FIREBASE_APP_ID='valor-de-la-configuracion-web'
   export NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID='168765508712'
   ```

   No guardar esos valores de entorno en archivos versionados. Firebase API
   key y App ID son configuración cliente pública; nunca poner aquí una clave
   de cuenta de servicio, token OAuth privado o secreto.

4. Revisar nombres, región, políticas de IAM y dominio permitido antes de
   ejecutar el despliegue. El comando crea recursos/cambia permisos y genera
   cargos según el uso y la configuración de GCP.

## Despliegue completo

Desde la raíz del repositorio:

```bash
chmod +x sources/deploy/deploy.sh
./sources/deploy/deploy.sh
```

El script sigue este orden:

1. Habilita APIs y crea Artifact Registry/cuentas de servicio si no existen.
2. Otorga `roles/datastore.user` a la cuenta de servicio del microservicio Go.
3. Construye y despliega Go en Cloud Run privado.
4. Despliega el gateway público y le otorga `roles/run.invoker` sobre Go.
5. Compila `next export` apuntando al gateway y despliega Firebase Hosting,
   reglas e índices de Firestore.

El gateway valida los Firebase ID tokens. El servicio Go está protegido por
Cloud Run IAM y el gateway envía un Google ID token de servicio.

El script configura `INTERNAL_AUTH_AUDIENCE` con la URL del servicio Go,
`INTERNAL_AUTH_ALLOWED_EMAILS` con la cuenta de servicio del gateway y
`TRUST_PROXY=1` en el gateway para interpretar correctamente las cabeceras
forwarded de Cloud Run.

## Despliegues parciales

El despliegue completo exige Firebase Auth configurado. Para desplegar solo
backend, se pueden usar los `gcloud builds submit`/`gcloud run deploy` del
script; revisar y aplicar también los bindings IAM definidos ahí. Para publicar
solo Hosting, primero compilar con `NEXT_PUBLIC_API_BASE_URL` y variables
`NEXT_PUBLIC_FIREBASE_*` exportadas, y luego ejecutar:

```bash
firebase deploy --project dotted-wind-332118 \
  --only hosting,firestore:rules,firestore:indexes
```

## Validación posterior

```bash
curl -i https://task-manager-gateway-<hash>-<region>.run.app/health
curl -i https://task-manager-gateway-<hash>-<region>.run.app/api/v1/tasks
```

La segunda llamada debe responder `401 application/problem+json` sin Bearer
token. Completar también el flujo manual de Google login, CRUD y paginación.
