# Spec — Front-end Task Manager

> Versión 2 (13-dic-26). Alineada con el código de `sources/frontend`. Los cambios respecto a la v1 están al final.

## Historias de usuario

| ID | Historia | Criterios de aceptación |
|---|---|---|
| FE-1 | Como usuario quiero iniciar sesión con Google | Botón "Continuar con Google". Usa popup y, si el navegador lo bloquea, pasa a redirect. Sin sesión, `/tasks` redirige a `/login`, y con sesión `/login` y `/` redirigen a `/tasks` |
| FE-2 | Como usuario quiero ver mi nombre y correo en el header | `AppHeader` muestra la foto (o las iniciales si falla), el nombre y el correo del perfil de Firebase, más un botón de cerrar sesión que vuelve a `/login` |
| FE-3 | Como usuario quiero ver mis tareas cargándose al hacer scroll | Primera página de 10. Al acercarse al sentinel (240 px antes) se pide `cursor=nextCursor`, hasta que `hasMore=false`. Se muestran skeletons mientras carga y un botón de reintento si falla |
| FE-4 | Como usuario quiero crear una tarea | Formulario con título (1–120, requerido) y descripción (0–1000) con contador de caracteres. La tarea creada aparece arriba con animación y un toast de éxito. Un 422 muestra el primer error de campo |
| FE-5 | Como usuario quiero marcar una tarea como completada | Botón check con actualización optimista. El título se tacha (`line-through` con transición) y la tarjeta queda deshabilitada mientras se procesa. Si falla, se recarga la lista |
| FE-6 | Como usuario quiero eliminar una tarea | Botón papelera sin confirmación. La tarea se quita de forma optimista y, si falla, se recarga la lista y se muestra un toast de error |
| FE-7 | Cada tarea muestra id, título, descripción, fecha `dd-mmm-yy` y hora `hh:mm` | Ej.: `#01JF…`, `13-dic-26`, `14:05` (24 h, zona `NEXT_PUBLIC_TIME_ZONE`, por defecto `America/Guayaquil`). Los meses salen de una tabla fija porque `Intl` devuelve "sept" o "dic." según la versión de ICU |

## Reglas de UI
- Una columna responsive en modo claro, con acentos índigo/violeta (`brand`/`accent` en `tailwind.config.ts`).
- Resumen del día con contadores de pendientes y completadas y una barra de progreso.
- Iconos font-awesome: `faGoogle`, `faCheck`, `faTrashCan`, `faPlus`, `faArrowRightFromBracket`, `faCircleNotch`, `faListCheck`, `faInbox`, `faArrowRotateRight`, entre otros.
- Animaciones (`tailwind.config.ts`): `fade-up` al entrar cada tarea, `pop-in` para los toasts, `shimmer` en los skeletons, `float` en el splash y elevación al hacer hover. La keyframe `strike-in` está definida pero no se usa.
- Mensajes en español y accesibilidad básica: `aria-label` en los botones de icono y `role="status"` en los toasts.

## Errores
- 401: un único reintento con el token renovado (`getIdToken(true)`). Si persiste, se muestra el error.
- Otros errores: toast con el primer error de campo, o con `detail` o `title` del problem+json.
- Sin red o con un tiempo de espera de 15 s: mensaje propio ("No se pudo conectar…" o "El servidor tardó demasiado…").

## Cambios respecto a la v1
| v1 | v2 (código real) | Motivo |
|---|---|---|
| FE-2 usa `GET /api/v1/me` | Usa el perfil de Firebase; `api.me()` existe pero no se usa | Evita una llamada y un estado de carga más; los datos son los mismos |
| FE-6 con confirmación en línea | Sin confirmación, optimista | Simplicidad; el toast informa del resultado |
| 401 persistente → cerrar sesión | Se muestra el error | El guard ya redirige cuando Firebase pierde la sesión |
