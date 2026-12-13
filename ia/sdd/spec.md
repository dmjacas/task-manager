# Spec — Front-end Task Manager

## Historias de usuario

| ID | Historia | Criterios de aceptación |
|---|---|---|
| FE-1 | Como usuario quiero iniciar sesión con Google | Botón "Continuar con Google"; popup con fallback a redirect; sin sesión, `/tasks` redirige a `/login` |
| FE-2 | Como usuario quiero ver mi nombre y correo en el header | `AppHeader` muestra avatar, nombre y correo (de `GET /api/v1/me`, con el perfil de Firebase mientras carga) y un botón de cerrar sesión |
| FE-3 | Como usuario quiero ver mis tareas cargándose al hacer scroll | Primera página de 10; al ver el sentinel se pide `cursor=nextCursor`; se detiene cuando `hasMore=false`; skeletons mientras carga |
| FE-4 | Como usuario quiero crear una tarea | Formulario con título (1–120, requerido) y descripción (0–1000); contador de caracteres; la tarea aparece arriba con animación; errores 422 por campo |
| FE-5 | Como usuario quiero marcar una tarea como completada | Botón check; actualización optimista; el título y la descripción se tachan (`line-through`) |
| FE-6 | Como usuario quiero eliminar una tarea | Botón papelera con confirmación en línea; salida animada; actualización optimista con rollback si falla |
| FE-7 | Cada tarea muestra id, título, descripción, fecha `dd-mmm-yy` y hora `hh:mm` | Ej.: `#01JF…`, `13-dic-26`, `14:05` (24 h, zona `America/Guayaquil`) |

## Reglas de UI
- Diseño simple de una columna, responsive, en modo claro con acentos índigo/violeta.
- Iconos font-awesome: `faGoogle`, `faCheck`, `faTrash`, `faPlus`, `faRightFromBracket`, `faCircleNotch`, `faClipboardList`.
- Animaciones: entrada `fade-up` de cada tarea, tachado animado, salida `fade-out`, shimmer en skeletons, hover con elevación.
- Mensajes en español.

## Errores
- 401 → un reintento con token renovado; si persiste, cerrar sesión e ir a `/login`.
- Otros errores → toast/banner con `title` y `detail` del problem+json.
