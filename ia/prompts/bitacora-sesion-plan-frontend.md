# Bitácora de prompts — Sesión "Plan + Front-end (SDD)"

Registro cronológico de los prompts que el usuario le dio a esta sesión de agente (Claude Code, Claude Opus 5.5) y lo que produjo cada uno.
Los prompts se copian textualmente. Las horas son de Ecuador (UTC-5) y salen de las marcas de tiempo de los archivos generados.

> Hay otra sesión de agente trabajando en paralelo; sus prompts están en [`prompts-del-usuario.md`](./prompts-del-usuario.md).

| # | Hora | Fase del plan |
|---|---|---|
| 1 | ~14:20 | Planificación |
| 2 | ~14:25 | Planificación |
| 3 | 14:29 | Fase 4 — Front con SDD |
| 4 | 14:35 | Fase 4 (conflicto entre sesiones) |
| 5 | 14:38 | Fase 4 |
| 6 | 14:42 | Seguimiento del plan |
| 7 | 14:51 | Evidencia IA (`ia/prompts`) |
| 8 | 14:53 | Evidencia IA (`ia/prompts`) |
| 9 | 14:54 | Fase 4 — build, tests y E2E |
| 10 | 15:05 | Seguimiento del plan |
| 11 | ~15:06 | Fase 5 — Scripts DB |
| 12 | ~15:09 | Fase 5 (Java instalado) |
| 13 | 15:11 | Evidencia IA (`ia/prompts`) |
| 14 | ~15:13 | Seguimiento del plan |
| 15 | — | Evidencia IA (`ia/prompts`) |
| 16 | — | Seguimiento del plan |
| 17 | — | Artefactos de despliegue |
| 18 | — | Despliegue |
| 19 | — | Diagnóstico de Google SSO |
| 20 | — | Configuración de Google SSO |
| 21 | — | Configuración de Google SSO |
| 22 | — | Seguridad y secretos |
| 23 | — | Actualización de la bitácora |
| 24 | — | Documentación (`readme.md`) |
| 25 | — | Despliegue Cloud Run |
| 24 | 15:31 | Seguimiento del plan |
| 25 | 15:39 | Seguimiento del plan |
| 26 | 15:41 | Seguimiento del plan |
| 27 | ~15:43 | Estructura de entrega (E8) |
| 28 | ~15:46 | SDD y OAS (N2, N4) |
| 29 | ~15:49 | Producción (story 3.2) |
| 30 | 15:53 | Seguimiento del plan |
| 31 | ~15:56 | Evidencia IA (`/ia`) |
| 30b | — | Actualización de la bitácora |
| 32 | ~15:57 | Seguimiento del plan |
| 33 | ~16:00 | Postman y SoapUI (E1) |
| 34 | 16:01 | Seguimiento del plan |
| 35 | ~16:05 | Ejecutar colecciones (Postman) |
| 36 | 16:06 | Seguimiento del plan |
| 37 | 16:10 | Bonus GraphQL (N8) |
| 38 | ~16:13 | Totales reales (API + front) |
| 39 | 16:16 | Seguimiento del plan |
| 40 | ~16:20 | SoapUI |
| 41 | 16:22 | Seguimiento del plan |
| 42 | ~16:23 | Prueba con usuario real (T14) |
| 43 | ~16:20 | Despliegue completo (Go, gateway, Hosting) |
| 44 | 16:24 | Actualizar la bitácora |
| 45 | ~16:26 | Índice del video (E2) |
| 46 | 16:28 | Documentar E1 (corrida opcional) |
| 47 | ~16:33 | Enlace del video (E2) |
| 48 | 16:34 | Pausas y hora de fin (E3) |
| 49 | 16:34 | Análisis de pendientes |
| 50 | ~16:36 | Ajustes cosméticos |
| 51 | 16:40 | Confirmar el uso de MCP |
| 52 | 16:39 | Listar pendientes |
| 53 | 16:43 | Actualizar el README raíz |

---

## 1. Análisis del plan contra el examen

**Prompt**
> analiza el plan @task-manager.md y mejoralo basado en los requerimientos del documento @"02 - Examen práctico Ing. SW IA - v.1.0.pdf"

**Resultado:** el agente leyó el PDF y el plan v1, encontró los huecos y armó un plan de mejora. La sesión se interrumpió antes de aplicarlo.

## 2. Continuación

**Prompt**
> continua

**Resultado:** el agente reescribió `task-manager.md` como v2. Cambios principales:
- **Reglas del examen:** pausas, grabación y correo de entrega.
- **Pesos:** columna de peso por requisito y prioridad según esos pesos.
- **Estructura:** la raíz queda con la estructura exacta de entrega (`docs/` se reparte entre `ia/` y `sources/docs/`).
- **Metodologías:** BMad con `bmad-method`, SDD con Spec Kit y OAS con Spectral, más Postman y SoapUI.
- **Alcance:** se recortó para que sea más simple.
- **Fecha:** formatter propio para `dd-mmm-yy`.
- **Cronograma:** nuevo, con buffer.

## 3. Implementación del front-end

**Prompt**
> analiza el plan @task-manager.md  e implementa la parte del front en nextjs con reactjs

**Resultado:**
- **Artefactos SDD** en `ia/sdd/`: `constitution.md`, `spec.md`, `plan.md` y `tasks.md`.
- **Scaffold** de Next.js 16 + React 19 en `sources/frontend` (export estático, TanStack Query, Firebase Auth, font-awesome, Vitest).
- **Código:** componentes, contexto de auth (Observer), adapter, facade del API, strategy de fecha y modo demo.
- **Tests:** 11 en verde.

Durante el trabajo apareció otra sesión de agente escribiendo en la misma carpeta. Cambió la configuración a Tailwind 3 y reescribió varios archivos. El agente se detuvo y preguntó cómo seguir.

## 4. Decisión ante el conflicto entre sesiones

**Pregunta del agente:** ¿Cómo sigo, dado que otra sesión sobrescribió la configuración del front?

**Respuesta del usuario:** "Adopto su config"

**Resultado:** el agente comprobó que la otra sesión seguía escribiendo archivos (adapter, types, date-strategy). Se detuvo para no pisarla y le informó al usuario.

## 5. Continuar solo con la Fase 4

**Prompt**
> continua solo con ### Fase 4 — Front con SDD

**Resultado:**
- Borró los archivos propios que habían quedado huérfanos, porque duplicaban los de la otra sesión.
- **Corrigió `lib/format/date-strategy.ts`:**
  - Problema: `Intl` en `es` devuelve `sept`, que no cumple `dd-mmm-yy`.
  - Solución: tabla fija de meses de 3 letras y zona horaria `America/Guayaquil` (`NEXT_PUBLIC_TIME_ZONE`).
- Retiró sus tests, que duplicaban la carpeta `test/` de la otra sesión.
- Dejó 30/30 tests y el typecheck en verde.
- Volvió a haber choque: la otra sesión cambió a la vez la firma del constructor en su test. El agente se detuvo.

## 6. Análisis de lo implementado y actualización del plan

**Prompt**
> analiza lo implementado y actualiza el plan

**Resultado:**
- **Verificación:** `go test` en verde, gateway 16/16, Spectral sin errores (6 warnings). En el front, `tsc` y el build fallan por el constructor de fecha.
- **Plan:** se agregó a `task-manager.md` la sección "Estado actual" con:
  - estado por requisito (🟢 🟡 🔴);
  - desviaciones aceptadas;
  - próximos pasos en orden de prioridad.
- **Secciones ajustadas:** estructura (§3), patrones reales (§5), fases con avance (§7) y riesgos nuevos (§8).

## 7. Bitácora de prompts

**Prompt**
> crea en @ia/prompts un md con los promps que te pida como una vitacora del desarrollo

**Resultado:** este archivo. Los prompts siguientes de esta sesión se agregan al final con el mismo formato.

## 8. Sección de prompts de Claude

**Prompt**
> agrega una seccion claude con tus pronts

**Resultado:** se agregó la sección "Claude" que sigue.

## 9. Desbloquear el build y prueba E2E local

**Prompt**
> Frontend: arreglar la prueba y el typecheck de date-strategy.test.ts; ahora fallan por desacuerdo entre la firma actual del formatter y la prueba. Falta verificar next build y completar la prueba E2E.

**Resultado:**
- `test/date-strategy.test.ts`: el test llamaba `new SpanishDateFormatStrategy("es", "America/Bogota")`, pero el constructor solo recibe `(timeZone)`. Se cambió a `new SpanishDateFormatStrategy("America/Bogota")`.
- `tsc --noEmit` pasa sin errores, `vitest run` pasa 30 de 30 tests en 7 archivos y `next build` genera el export estático (`/`, `/login`, `/tasks`).
- Nuevo `ia/tools/e2e-local.sh`: levanta Go con el repo en memoria y el gateway con `AUTH_MODE=dev`, y recorre el flujo de la UI contra la API real. Cubre 401 sin token, `/me`, crear 25 tareas, 422 por título vacío, 3 páginas (10 + 10 + 5) sin duplicados, orden por la más reciente, completar idempotente, eliminar seguido de 404, y CORS. Resultado: 20 de 20 ok.
- Hubo dos fallos que venían del script, no de la app. El script mandaba `Content-Type: application/json` sin cuerpo y Fastify responde 400; el front no lo hace. Además, `go run`/`tsx` dejaban procesos hijos vivos, lo que contaminaba la siguiente corrida. Ahora el script compila el binario y usa `setsid` para detener el grupo completo.

## 10. Actualización del plan de implementación

**Prompt**
> actualiza el plan de implementacion

**Resultado:** antes de tocar `task-manager.md`, el agente volvió a correr las verificaciones: `go test` y la Vitest del gateway (16/16) en verde, y Spectral con 0 errores y 6 warnings. También revisó el estado de git: 2 commits en `origin/master`. Con eso:
- Se actualizó "Estado actual" (15:05): el front ya compila, los tests pasan 30/30 y hay una fila nueva para la E2E local (20/20).
- F3, F6 y N8 se actualizaron con la nueva evidencia. Git pasó de 🔴 a 🟡; falta confirmar que el repo es público.
- Se reordenaron los próximos pasos, quitando el build, que ya está resuelto. Se agregaron la limpieza de `ia/sdd/` (cita archivos inexistentes) y la prueba de la UI en el navegador.
- El smoke test de la Fase 6 ahora reutiliza `ia/tools/e2e-local.sh` con `GATEWAY=<url>`.

## 11. Implementar la Fase 5

**Prompt**
> implementa fase 5

**Resultado:** otra sesión ya había creado `scripts-db/` con las reglas, el índice y un seed de 2 tareas. El agente construyó sobre eso:
- `seed/tasks.json` ahora tiene 38 tareas: 35 de `local-dev` y 3 de `demo-user`. Los ULID derivan de `createdAt`.
- Nuevo `seed/seed.mjs`, un cargador REST sin dependencias.
- Nuevo `setup.sh --emulator [--check] | --prod [--uid]`.
- `e2e-local.sh` tiene un modo nuevo contra el emulador.

El emulador necesita Java y no estaba instalado. La descarga de un JRE portátil fue bloqueada por el modo de permisos, y el usuario rechazó una prueba con un servidor falso.

## 12. Continuar con Java instalado

**Prompt**
> ya instale java continua

**Resultado:**
- La primera corrida de `setup.sh --emulator --check` dio 23 de 24. Falló "completar idempotente": Firestore guarda microsegundos, pero la respuesta recién creada traía nanosegundos.
- Se agregó `domain.StoredTime` (UTC truncado a µs), que ahora usan `Complete`, el handler de creación y el repositorio de Firestore. También se agregó un test.
- Después del arreglo: emulador 24/24, memoria 20/20 y `go test` en verde.
- Se actualizó la Fase 5 en `task-manager.md`.

## 13. Actualizar la bitácora

**Prompt**
> actualiza la vitacora de los promt

**Resultado:** se agregó esta entrada. Las horas de los prompts 11 y 12 se corrigieron con las marcas reales: el seed es posterior a las 15:05:40 y la primera corrida contra el emulador fue a las 15:10. También se agregó C6 en la sección de Claude.

## 14. Qué queda pendiente

**Prompt**
> que queda pendiente  ?

**Resultado:** el agente revisó el repositorio y respondió con los pendientes ordenados por peso:
- **Commit:** todo está en el área de preparación (staged) y nada está commiteado.
- **Peso 5:** BMad sin evidencia (`ia/agents/` y `docs/bmad/` vacíos) y estructura de la raíz, que tiene `docs/`, `deploy/` y ahora además `firebase.json` y `.firebaserc`.
- **Despliegue:** Cloud Run, Hosting, `setup.sh --prod`, Postman/SoapUI y la prueba final.
- **Documentación:** SDD desactualizado, prompts `sdd-*`/`oas-*` y las 6 warnings de Spectral. Faltan `readme.md`, `patterns.md`, `video/README.md`, `ia/log.md` y el contenido de `ia/mcp`, `ia/skills` e `ia/tools`.
- **Otros:** prueba de la UI en el navegador, GraphQL y la entrega.

También borró `firestore-debug.log`, que dejó su corrida del emulador (ya estaba en `.gitignore`).

---

# Claude — prompts e instrucciones generados por el agente

Estos son los prompts que Claude escribió durante la sesión:
- planes enviados para aprobación;
- preguntas al usuario;
- especificaciones SDD, que se usaron como prompt para generar el código.

En esta sesión no se lanzaron subagentes, así que no hay prompts dirigidos a otros agentes.

## C1. Plan de mejora enviado para aprobación (respuesta al prompt 2)

Claude trabajó en *plan mode* y presentó este plan, que el usuario aprobó antes de reescribir `task-manager.md`.
Archivo original: `~/.claude/plans/continua-wobbly-hopcroft.md`.

> **Plan: mejorar `task-manager.md` según el examen (PDF v1.0)**
>
> **Context:** `task-manager.md` ya cubre bien los requisitos funcionales y la arquitectura. Al compararlo con el PDF aparecen huecos que restan puntos ponderados:
> - la estructura de entrega (peso 5) no se respeta por `docs/` en la raíz;
> - no se usan SoapUI ni Postman (peso 2);
> - faltan las reglas de grabación con pausas y el correo final;
> - no se prioriza por pesos;
> - el alcance es grande para 8 h, lo que choca con "Simplicidad".
>
> **Cambios:**
> 1. Sección "Reglas del examen": 8 h incluida la subida, 3 pausas de ≤1 h, grabación continua y correo de entrega. Preparación previa sin código.
> 2. Columna **Peso** en la trazabilidad, con filas nuevas (SoapUI/Postman, tiempos, correo).
> 3. Raíz exacta `/sources /video /oas /scripts-db /ia readme.md`, con `docs/` repartido en `ia/` y `sources/docs/`.
> 4. BMad real (`npx bmad-method install`), SDD con Spec Kit, VibeCoding OAS con Spectral, y Postman/SoapUI.
> 5. Recorte de alcance: API mínima, 2 patrones principales por capa, GraphQL mínimo al final.
> 6. Formatter `dd-mmm-yy` propio (Intl da `dic.`), dominios autorizados, CORS y seed de unas 35 tareas.
> 7. Cronograma con 10 min de buffer.
> 8. Riesgos nuevos y checklist ampliado.
>
> **Verificación:** cada viñeta del PDF tiene su fila en §1, la raíz tiene solo las carpetas exigidas y el cronograma suma ≤ 8 h.

## C2. Especificación SDD usada como prompt de generación (prompt 3)

Siguiendo la constitución SDD, Claude escribió primero la spec y después generó el código desde ella. Las especificaciones completas están en `ia/sdd/`:

| Artefacto | Función como prompt |
|---|---|
| `ia/sdd/constitution.md` | Reglas no negociables: 100% IA, el contrato manda (`oas/openapi.yaml`), sin usuarios anónimos, paginación solo en servidor, simplicidad, patrones marcados con `PATTERN:`, configuración separada, tests |
| `ia/sdd/spec.md` | Historias FE-1…FE-7 con criterios de aceptación (login, header, scroll, crear, completar, eliminar, campos y formatos) |
| `ia/sdd/plan.md` | Mapa componente → responsabilidad → historia |
| `ia/sdd/tasks.md` | Tareas T1…T12 ejecutadas en orden |

> Nota: `plan.md` y `tasks.md` describen la primera versión del front. Hay que actualizarlos al código final (ver la Fase 4 del plan).

## C3. Pregunta al usuario ante el conflicto entre sesiones (prompt 4)

> Mientras yo generaba el front en sources/frontend, otro proceso (parece otra sesión de agente) sobrescribió a las 14:35 package.json, tsconfig.json, next.config.mjs, postcss.config.mjs y .env.example. Pasó el proyecto a Tailwind 3 con tailwind.config.ts, añadió RTL y MSW, y usa el proyecto GCP dotted-wind-332118. También instaló skills en .agents/. Mis componentes, lib/ y tests siguen ahí, pero ahora el build falla por la mezcla. ¿Cómo sigo?
>
> - **Detén la otra; sigo yo:** paras la otra sesión y yo restauro mi config (Tailwind 4).
> - **Adopto su config:** me adapto a su Tailwind 3 + RTL/MSW. ← *elegida*
> - **Me detengo yo:** dejo el front a la otra sesión y resumo lo generado.

## C4. Propuesta de coordinación al usuario (cierre de los prompts 4 y 5)

> Lo correcto es que trabaje una sola sesión en el front. Cuando la otra termine, o la detengas, puedo hacer una de dos cosas:
> 1. Integrarme a su estructura: uso sus `lib/types/task.ts`, `date-strategy.ts` y `task-adapter.ts`, borro mis duplicados, ajusto mis componentes a `status` y a Tailwind 3, y dejo build y tests en verde.
> 2. Dejarle el front a la otra sesión: le pasas esta lista para que reutilice lo que le sirva.

> Para que no nos sigamos pisando, sugiero dejarle el front a la otra sesión y pasarle estos tres puntos: la firma del constructor de fecha, que hay que conservar la tabla fija de meses, y la actualización de `ia/sdd/`.

## C5. Regla de trabajo guardada en la memoria del agente (prompt 7)

Claude guardó esta instrucción en su memoria persistente del proyecto (`~/.claude/projects/…/memory/prompt-log-bitacora.md`) para mantener la bitácora en sesiones futuras:

> Append every new user prompt (verbatim, with time and a short result summary) to `ia/prompts/bitacora-sesion-plan-frontend.md`. Do not edit `ia/prompts/prompts-del-usuario.md`, which belongs to a parallel agent session.

## C6. Aviso de coordinación al usuario (cierre de los prompts 11 y 12)

Mientras se implementaba la Fase 5, otra sesión hizo commits y preparó archivos de esta sesión para un commit (`git add`). Claude cerró su respuesta con este aviso:

> Otra sesión trabajando a la vez: alguien está preparando un commit (ya puso en cola mis archivos de `scripts-db/`) y está editando `deploy/deploy.sh` en este momento. Mis cambios en Go, en `task-manager.md` y en la bitácora no están en esa cola ni en ningún commit. Revisa qué entra en ese commit para no perderlos.

Además, en esta sesión se escribieron dos herramientas que funcionan como instrucciones ejecutables y que sirven de evidencia:
- `ia/tools/e2e-local.sh`: prueba E2E de la API en memoria, contra el emulador o contra un entorno desplegado.
- `scripts-db/setup.sh` y `scripts-db/seed/seed.mjs`: preparación reproducible de Firestore.

---

# Continuación — prompts del usuario en la sesión de despliegue

Se agregan cronológicamente los prompts recibidos después de la bitácora anterior.
Se conservan literalmente, incluidos errores tipográficos. Las horas exactas no
están disponibles para todos los mensajes; se omiten para no inventarlas.

## 15. Registrar los prompts iniciales

**Prompt**
> crea en la carpeta @ia/prompts un md con los poront que he escrito hasta ahora

**Resultado:** se creó `ia/prompts/prompts-del-usuario.md` con los prompts iniciales de esta sesión.

## 16. Revisar pendientes del plan

**Prompt**
> que queda pendiente en el plan de implementacion

**Resultado:** se comparó el estado del repositorio con las fases del plan y se resumieron los pendientes, incluyendo la validación del frontend, BMad/SDD, Firestore, despliegues y documentación.

## 17. Preparar artefactos de Google Cloud

**Prompt**
> crea los artefactos en google para desplegar el proyecto

**Resultado:** se añadieron `.firebaserc`, `firebase.json`, reglas e índices de Firestore, datos de seed y archivos de despliegue en `deploy/`. Se verificó que el sitio de Firebase Hosting `dotted-wind-332118` existía.

## 18. Ejecutar el despliegue

**Prompt**
> ejecuta el deploy

**Resultado:** se desplegaron Firestore Native en `southamerica-east1`, Artifact Registry, las cuentas de servicio, el servicio Go privado, el gateway y el frontend en Firebase Hosting. Se publicaron también reglas e índices. Se corrigió el build de Cloud Build durante la ejecución. El smoke test confirmó Hosting `200`, gateway anónimo `401` y CORS; `/healthz` del gateway presentó una respuesta `404` de Google Front End.

## 19. Reportar error de Google SSO

**Prompt**
> No se pudo iniciar sesión con Google. Intenta de nuevo.

**Resultado:** la API de Firebase devolvió `CONFIGURATION_NOT_FOUND`. Se identificó que Firebase Authentication no estaba inicializado en el proyecto.

## 20. Solicitar comando para permitir cuentas Google

**Prompt**
> genera el comando de gcloud para que permina atuenticacion de cualquer correo de google

**Resultado:** se explicó que no hay un subcomando directo de `gcloud`; se entregó una secuencia con Identity Platform REST API y se indicó que se requieren credenciales OAuth de tipo Web.

## 21. Autorizar configuración directa

**Prompt**
> puedes hacerlo tu mismo

**Resultado:** se habilitó Identity Toolkit API y se inicializó Firebase Authentication. Se comprobó que los dominios `dotted-wind-332118.web.app` y `dotted-wind-332118.firebaseapp.com` ya estaban autorizados. La configuración del proveedor Google quedó pendiente porque el proyecto no tenía un OAuth Client ID/Secret disponible.

## 22. Revisar secretos antes de publicar

**Prompt**
> analiza que no se tenga ningun token ni clave en el codigo para subir al repo

**Resultado:** no se encontraron claves privadas, API keys reales ni credenciales de servicio. Se identificaron el token ficticio `local-dev-token` en código de desarrollo/pruebas y la falta de exclusión de `.env.production` en `.gitignore`; no había archivos `.env.production` presentes.

## 23. Actualizar esta bitácora

**Prompt**
> actualiza los pront en la vitacora

**Resultado:** se añadieron a esta bitácora los prompts de la sesión de despliegue y un resumen de cada resultado.

## 24. Crear el README del repositorio

**Prompt**
> crea el readme del repositorio

**Resultado:** se creó `readme.md` en la raíz con descripción del proyecto, arquitectura, URLs desplegadas, configuración pendiente de Google OAuth, pasos locales, pruebas, despliegue y prácticas de seguridad. Se documentó que el script de despliegue debe alinearse con la autenticación interna exigida actualmente por el servicio Go.

## 25. Desbloquear y volver a desplegar Cloud Run

**Prompt**
> Desbloquear el deploy 🔴: deploy.sh todavía no tiene las variables de entorno nuevas.
> - Para task-manager-go faltan INTERNAL_AUTH_AUDIENCE=${GO_URL} e INTERNAL_AUTH_ALLOWED_EMAILS=task-manager-gateway@${PROJECT_ID}.iam.gserviceaccount.com.
> - Para el gateway falta TRUST_PROXY=1.
> - Después hay que volver a desplegar.

**Resultado:** `sources/deploy/deploy.sh` ahora configura las variables de autenticación interna para Go y `TRUST_PROXY=1` para el gateway. Se construyeron las imágenes y se desplegaron Cloud Run: Go quedó en `task-manager-go-00003-7tn`, gateway en `task-manager-gateway-00002-6zc`. Verificación: gateway responde `401 application/problem+json` sin token; ambas revisiones están listas y sus variables están configuradas. También se actualizó `ia/task-manager.md` y este README. No se desplegó de nuevo el frontend porque no tuvo cambios.

## 24. Análisis de pendientes

**Prompt**
> analiza que queda pendiente ?

**Resultado:** el agente cruzó el checklist de `task-manager.md` (§3 y §9) con el estado real del repositorio, Cloud Run y Hosting, y con el informe del agente Dev de BMad. Pendientes encontrados: hacer commit de las stories; añadir las variables `INTERNAL_AUTH_*` en `deploy.sh` antes de volver a desplegar; mover `deploy/` a `sources/`; crear `readme.md`, `video/README.md` e `ia/log.md`; exportar las colecciones Postman y SoapUI; actualizar `ia/sdd/` y guardar los prompts de SDD y OAS; correr `setup.sh --prod`; GraphQL es opcional.

## 25. Actualizar el plan

**Prompt**
> actualiza el plan

**Resultado:** se reescribió la sección "Estado actual" de `task-manager.md` con la foto de las 15:39:
- verificación actualizada: Go, gateway 32/32, front 30/30, E2E 20/20, emulador 24/24 y la comprobación en producción;
- estado por requisito: BMad, Cloud Run y Hosting pasan a hechos o casi hechos;
- nuevas desviaciones aceptadas;
- 10 próximos pasos, empezando por el bloqueante de las variables `INTERNAL_AUTH_*` en `deploy.sh`.

También se marcaron en el checklist §9 los ítems ya cumplidos.

## 26. Listar pasos pendientes

**Prompt**
> lista pasos pendientes

**Resultado:** se listaron los 10 próximos pasos de `task-manager.md`, verificados contra el repositorio. Las stories ya estaban commiteadas (`2edf23a`); faltaba commitear el plan y la bitácora. `deploy.sh` seguía sin las variables `INTERNAL_AUTH_*` ni `TRUST_PROXY`, y no existían `readme.md`, `ia/log.md` ni `video/README.md`.

## 27. Ordenar la raíz del repositorio

**Prompt**
> implementa paso 3

**Resultado:** la raíz quedó con la estructura que pide el examen.
- Se movió `deploy/` a `sources/deploy/` con `git mv`. En `deploy.sh` se corrigieron `ROOT_DIR` (ahora `../..`) y la ruta de `cloudbuild-gateway.yaml`.
- Se movió `task-manager.md` a `ia/task-manager.md`.
- El PDF del examen salió del índice de git (sigue en local y está en `.gitignore`). Se borró `firestore-debug.log`, que ya estaba ignorado.
- `firebase.json` y `.firebaserc` se quedan en la raíz porque la CLI de Firebase los busca ahí. La decisión quedó justificada en `readme.md` y en `sources/deploy/README.md`.
- Se actualizaron las rutas en `readme.md`, `sources/deploy/README.md`, el Dockerfile del gateway, `ia/agents/pm.md`, `ia/bmad/prd.md` e `ia/bmad/architecture.md`.
- Las stories y los prompts no se tocaron porque son registros históricos.

## 28. SDD y OAS al día

**Prompt**
> paso 4

**Resultado:**
- **SDD:** `ia/sdd/` pasó a la v2, alineada con el código real. `spec.md`, `plan.md` y `tasks.md` tienen tablas de cambios respecto a la v1: sin `lib/config.ts`, sin `use-tasks.ts`, sin modo demo, con store Observer y Toast, FE-2 sin `/me` y FE-6 sin confirmación. La constitución pasó a Tailwind 3 y a la regla real de configuración. Se marcó como pendiente T14 (UI en el navegador contra producción).
- **Vitest:** se borró el `vitest.config.mts` duplicado y el front sigue en 30/30.
- **OAS:** se añadieron `description` a `getHealth`, `getMe`, `getTask`, `updateTask`, `deleteTask` y `completeTask`, redactadas a partir del código. Spectral quedó sin errores ni warnings y el gateway sigue en 32/32.
- **Prompts:** nuevos `ia/prompts/sdd-frontend.md` e `ia/prompts/oas-vibecoding.md`, con los prompts textuales tomados de las bitácoras. El texto detallado con el que se generó el OAS inicial no quedó registrado; se cita el prompt del usuario y el plan de entrada.

## 29. Verificación en producción

**Prompt**
> implementa paso 5

**Resultado:**
- **Antes de desplegar:** el proyecto GCP aloja otros servicios, así que el agente comparó primero las reglas desplegadas con las del repo. Eran iguales y el índice ya estaba READY.
- **`setup.sh --prod`:** ejecutado sin cambios efectivos. El seed se omitió porque requiere un uid.
- **Smoke test:**
  - sin token, con `local-dev-token` y con un token falso → 401 problem+json;
  - Go directo → 403;
  - CORS restringido a `web.app`;
  - Hosting → 200.
- **`/healthz` 404:** la causa es que el front end de Cloud Run reserva las rutas terminadas en `z` (`/livez` y `/readyz` sí llegan al gateway). Se añadió `GET /health` al gateway, con su test (33/33), y al OAS (Spectral limpio). Se actualizaron `readme.md` y `sources/deploy/README.md`.
- **Firebase Auth:** el proveedor Google ya está habilitado y hay 1 usuario registrado.
- **Pendiente:** el redespliegue y la E2E con un ID token real, que requieren al usuario.

## 30. Actualizar el plan y listar pendientes

**Prompt**
> actualiza el plan y lista pendientes

**Resultado:** se reescribió "Estado actual" en `ia/task-manager.md` con la foto de las 15:53.
- **Hallazgos nuevos:**
  - otra sesión hizo commit y push (`9e61343`) y redesplegó a las 15:49 con `INTERNAL_AUTH_*` y `TRUST_PROXY`, pero la revisión del gateway no incluye `/health`;
  - el repo de GitHub no es público;
  - `ia/skills/` e `ia/mcp/` están vacías.
- **Cambios de estado:** N1 y N7 pasaron a 🟢 y se agregaron E2 (video) y E3 (`/ia`) como 🔴.
- **Corrección:** las horas de las entradas 27–29 de esta bitácora estaban estimadas por encima de la real; se corrigieron con las marcas de las corridas de tests (15:44 y 15:48).

## 30b. Actualizar la bitácora

**Prompt**
> actualiza la vitacora

**Resultado:** se agregó esta entrada al final de la bitácora y se dejó la hora sin especificar. Se renumeró como 30b porque la siguiente sesión también usó el 31.

## 31. Completar `/ia`

**Prompt**
> implementa paso 2

**Resultado:**
- **`ia/skills/README.md`:** las 5 skills instaladas en el front (`skills-lock.json`) y las capacidades de Claude usadas: plan mode, 4 subagentes BMad y memoria persistente.
- **`ia/mcp/README.md`:** según los transcripts de las 4 sesiones de Claude Code, no se usó ningún servidor MCP; solo herramientas nativas. Queda como pendiente confirmar si la otra sesión usó alguno. El agente intentó leer la base de datos local de esa otra herramienta y la política de permisos lo bloqueó, así que no se incluyó nada que no estuviera verificado.
- **`ia/tools/README.md`:** las herramientas usadas y cómo correr `e2e-local.sh`.
- **`ia/log.md`:** inicio a las 14:20 y línea de tiempo con evidencia (transcripts, commits, revisiones). Las pausas y la hora de fin quedan para el candidato.

## 32. Listar pendientes

**Prompt**
> que queda pendiente ?

**Resultado:** se revisó el estado en vivo. El repo sigue respondiendo 404 sin autenticar (no es público), el gateway sigue en `00002-6zc` con `/health` → 404, y `video/` sigue vacío, igual que los exports de Postman/SoapUI en `oas/`. Los cambios de `ia/` siguen sin commit.

## 33. Postman y SoapUI

**Prompt**
> implementa paso 4

**Resultado:** se interpretó como el paso 4 de la lista de pendientes de la entrada #32 (Postman y SoapUI).
- **Postman:** `oas/postman/task-manager.postman_collection.json` (v2.1) con entornos local y prod. Tres carpetas: `Public` (health y 401 sin sesión), `Tasks lifecycle` (crear, get, patch, list con cursor, completar idempotente, borrar y 404) y `Validation` (5 casos de 422). Cada request tiene `pm.test` contra los schemas del OAS.
- **SoapUI:** `oas/soapui/task-manager-soapui-project.xml` (5.x), con el servicio REST por recurso y operationId y una test suite equivalente con aserciones Groovy.
- **Generadores:** `build-collection.mjs` y `build-project.mjs` en cada carpeta; documentado en `oas/README.md`.
- **Verificación:** JSON y XML bien formados; con curl contra el gateway local se confirmaron los códigos esperados de `/health` y de los 4 casos de 422. La corrida con newman quedó bloqueada por permisos, y SoapUI no está instalado, así que ninguna de las dos suites se ha ejecutado entera.

## 34. Actualizar el plan y listar pendientes

**Prompt**
> actualiza plan y lista pendientes

**Resultado:** se actualizó "Estado actual" en `ia/task-manager.md` con la foto de las 16:01.
- **Hallazgos nuevos:** otra sesión redesplegó el gateway a las 15:58 (`00003-x66`) y `/health` ya responde 200; también hizo commit de `/ia` (`5edf9b6`), pero ese commit no está en `origin/master` porque el push falla por credenciales.
- **Cambios de estado:** el paso 3 pasó a ✅ y se agregó la fila de verificación de Postman/SoapUI (🟡).
- **Sigue igual:** el repo no es público y `video/` está vacío.

## 35. Ejecutar las colecciones

**Prompt**
> completa paso 3

**Resultado:** se tomó como el paso 3 de la lista de la entrada #34 (Postman y SoapUI).
- **Mejora:** la colección Postman crea una tarea previa, así que la página 2 por cursor se prueba de verdad en lugar de saltarse con el repo vacío. Esa tarea se borra al final.
- **newman local:** 21/21 requests y 48/48 aserciones (`oas/postman/reports/local.xml`).
- **newman prod, carpeta `Public`:** 4/4 requests y 8/8 aserciones: `/health` → 200 y tres casos de 401 problem+json (`reports/prod-public.xml`).
- **SoapUI:** se descargó SoapUI 5.7.2 al scratchpad (Java 21 disponible); la corrida con `testrunner` quedó bloqueada por permisos.
- **Pendiente:** la colección completa en prod, que requiere un Firebase ID token.

## 36. Actualizar pendientes

**Prompt**
> actualiza pendientes

**Resultado:** se actualizó "Estado actual" en `ia/task-manager.md` con la foto de las 16:06.
- **Hallazgos nuevos:** el repo ya es público (la API responde 200) y `master` está al día con `origin/master` (`59e8448`). Hay cambios en staging de otra sesión, entre ellos `mercurius` en el gateway: GraphQL está en curso.
- **Cambios de estado:** el paso 1 pasó a ✅, la fila de Git pasó a 🟢 y se anotó N8 como en curso.
- **Sigue igual:** falta la corrida de SoapUI, la prueba con un usuario real, el video y las pausas y la hora de fin en `ia/log.md`.

## 37. Implementar el bonus GraphQL

**Prompt**
> implementa 6. GraphQL (peso 2): solo si sobra tiempo.

**Resultado:** se implementó `POST /graphql` en el gateway con Mercurius 16, sin tocar el frontend ni el servicio Go.
- **Esquema:** `me`, `tasks(cursor, limit)` y `task(id)`; el enum `TaskStatus` conserva los valores `pending`/`completed` del contrato REST.
- **Reutilización:** los resolvers delegan en la misma `TaskFacade` y validan los argumentos con el `OasValidator` (`listTasks`, `getTask`), por lo que ULID, límite 1–50 y cursor no se duplican.
- **Seguridad:** se registra dentro del scope protegido, así que hereda el hook de Firebase y el rate limit por `uid`. Sin token responde `401 application/problem+json`.
- **Errores:** los fallos de resolución usan el sobre GraphQL (HTTP 200 con `errors`) y exponen `status`, `title` y los errores de campo en `extensions`.
- **Contrato y pruebas:** se documentó `/graphql` en `oas/openapi.yaml` (Spectral sin errores) y se añadieron 7 tests; gateway 40/40 y typecheck en verde.
- **E2E:** `ia/tools/e2e-local.sh` cubre ahora 7 comprobaciones GraphQL; corrida completa 27/27.
- **Despliegue:** se reconstruyó y desplegó solo el gateway en Cloud Run, revisión `task-manager-gateway-00004-kr6`. En producción `/graphql` responde 401 `problem+json` sin token y `/health` sigue en 200.

## 38. Totales reales en la lista de tareas

**Prompt**
> corregir en el font y en el api que en la lista de tareas salen solo las que se filtran no el total coloca en total de las tareas en pendiente compleadas y total

**Resultado:** las tarjetas Pendientes / Completadas / Total contaban solo las tareas de las páginas cargadas por el scroll. Ahora salen de un endpoint nuevo.
- **API:** `GET /api/v1/tasks/stats` → `{total, pending, completed}`.
  - En Go: `Stats` en el puerto `TaskRepository`, con un adaptador en memoria y otro de Firestore (dos agregaciones COUNT, sin leer documentos ni necesitar índice compuesto). La ruta estática va antes de `/tasks/{id}`.
  - En el gateway: tipo `TaskStats`, cliente, fachada, handler y ruta.
  - En el OAS: operación `getTaskStats` y schema `TaskStats`.
- **Front:** `TaskApiClient.stats()` y `useQuery` con clave propia (`["task-stats"]`, porque `["tasks"]` filtra por prefijo). Se refresca al terminar cada alta, completado o borrado y con el botón de actualizar. Se agregó la etiqueta "Total".
- **Tests:**
  - Go: handler (12 tareas con página de 5 → 12/9/3) y contrato del repositorio;
  - gateway: 41/41; front: 31/31, `next build` OK;
  - E2E local: 31/31, contra el emulador de Firestore: 35/35 (con deltas de stats al completar y eliminar);
  - Postman local: 22/22, 52 aserciones.
- **Se tocó con cuidado:** había otra sesión trabajando en GraphQL en el gateway, el OAS y el E2E. Se hicieron ediciones puntuales y se agregó `stats` al fake de `test/graphql.test.ts`.
- **Pendiente:** desplegar Go, el gateway y Hosting, y verificar en producción.

## 39. Actualizar el plan y listar pendientes

**Prompt**
> actualiza plan y lista pendientes

**Resultado:** se actualizó "Estado actual" en `ia/task-manager.md` con la foto de las 16:16.
- **Hallazgos nuevos:** se hizo commit y push de todo (`c091836`, árbol limpio) y el gateway se redesplegó a las 16:13 (`00004-kr6`) con `/graphql` y `/tasks/stats`. Pero Go `00004-9p4` es de las 15:58, anterior al endpoint, y Hosting sigue con el bundle viejo, así que el despliegue de los totales quedó a medias.
- **Cambios en los pendientes:** se agregó un paso para terminar el despliegue (Go y después Hosting) y se renumeraron los pasos siguientes.

## 40. Ejecutar SoapUI

**Prompt**
> paso 3

**Resultado:** se corrió el proyecto con `testrunner` de SoapUI 5.7.2 contra el stack local. Hubo tres problemas, todos corregidos en `oas/soapui/build-project.mjs`:
1. **Groovy y Java 21:** el Groovy de SoapUI 5.7.2 no compila sobre Java 21 (`Unsupported class file major version 65`) y solo hay JDK 21 instalado. Se reemplazaron todas las aserciones Groovy por nativas (JsonPath Match / Existence, Simple Contains) y Property Transfer.
2. **Property Transfer:** el elemento correcto según `soapui.xsd` es `<con:type>JSONPATH</con:type>`, no `sourcePathLanguage`; además el esquema exige `targetPath`.
3. **Cuerpo vacío:** SoapUI envía `Content-Type: application/json` en POST y DELETE aunque no haya cuerpo, y Fastify responde 400. Quitar `mediaType` no lo evita, así que `complete` y `delete` envían `{}`.

**Resultados:**
- local: 3/3 casos, 20 pasos y 79/79 aserciones;
- prod, caso `Public`: 10/10;
- reportes JUnit en `oas/soapui/reports/`, y `oas/README.md` actualizado con notas.

## 41. Actualizar el plan y listar pendientes

**Prompt**
> actualiza plan y lista pendientes

**Resultado:** se actualizó "Estado actual" en `ia/task-manager.md` con la foto de las 16:22.
- **Hallazgo nuevo:** el despliegue de los totales ya se completó fuera de esta sesión: Go `00005-t7g` (16:19), gateway `00005-d64` (16:20) y Hosting (16:20:41, con un bundle que llama a `tasks/stats`).
- **Cambios de estado:** el paso 4 pasó a ✅ y se registró SoapUI como ejecutado. Quedan sin commit el proyecto SoapUI corregido, sus reportes y la documentación.

## 42. Marcar como completada la prueba con usuario real

**Prompt**
> el paso 1 marcalo como completado

**Resultado:** el usuario confirmó la prueba con usuario real en producción (paso 1 de la lista de la entrada #41). Esta sesión no ejecutó ni vio esa prueba; se registra como confirmada por el usuario.
- **Plan (`ia/task-manager.md`):** el paso 5 pasó a ✅ y F1 a 🟢. Se actualizaron F3, F4 y N2.
- **SDD (`ia/sdd/tasks.md`):** T14 marcada como completada.
- **BMad:** el AC 4 de la story 3.2 pasó a "Hecho".

## 43. Despliegue completo

**Prompt**
> despliega

**Resultado:** se ejecutó `sources/deploy/deploy.sh` con el commit `c091836`. Antes se validaron las tres capas: Go (`go test` y `go vet`), gateway (41/41 y typecheck), front (31/31) y Spectral sin errores.
- **Revisiones nuevas:** Go `task-manager-go-00005-t7g` y gateway `task-manager-gateway-00005-d64`; Hosting se republicó con el bundle que consume `tasks/stats`, y se aplicaron reglas e índices de Firestore.
- **Smoke test en producción:** `/`, `/login` y `/tasks` → 200; `/health` → 200; `/api/v1/tasks`, `/api/v1/tasks/stats` y `/graphql` sin token → 401 `application/problem+json`.
- **Sin commit:** se dejaron en el árbol los cambios de la sesión paralela en `ia/` y `oas/soapui/`, ajenos a este despliegue.

## 44. Actualizar la bitácora

**Prompt**
> actualiza la vitacora de promps

**Resultado:** se completó el índice, al que le faltaban las entradas desde la 32, y se añadieron las entradas 43 y 44.
- **Numeración:** se renumeraron de forma continua las entradas recientes (37–46); las referencias anteriores de `ia/tools/README.md` y de los prompts SDD/OAS apuntan a entradas ≤31 y no cambian.
- **Contenido nuevo:** el despliegue completo de las 16:17–16:20 con las revisiones `00005` y la verificación en producción.

## 45. Índice del video

**Prompt**
> paso 1

**Resultado:** se tomó como el paso 1 de la lista de la entrada #41 (video).
- **Grabación:** ya existía en `video/`: `Screencast From 2026-12-13 14-22-46.mp4`, 757 MB, de 14:22:46 a ~16:24:54. Está fuera de git por la regla `*.mp4`.
- **`video/README.md`:** datos del archivo e índice por minuto, calculado con las marcas de `ia/log.md` y de esta bitácora (±2 min, sin haber visto el video), con el requisito y la evidencia de cada tramo y los puntos clave para el evaluador.
- **Plan y `ia/log.md`:** E2 pasó a 🟡 y se agregó la fila de la grabación.
- **Pendiente:** subir el video a un almacenamiento externo, pegar el enlace y revisar los minutos.

## 46. Documentar E1 y dejar opcional la corrida completa en producción

**Prompt**
> 2. Postman y SoapUI completos contra producción: son opcionales. Solo hace falta tu token y los dejan mejor documentados en E1.

**Resultado:** E1 pasó a 🟢. Las suites ya cubren el flujo autenticado en local y el caso público en producción; la corrida completa en prod queda explícitamente como opcional.
- **`oas/README.md`:** nueva sección *Corrida completa en producción (opcional)* con los tres pasos para obtener el Firebase ID token desde DevTools y los comandos de newman y `testrunner` con reportes JUnit. Se advierte que el token caduca en ~1 h y no se guarda en el repo, y que las suites crean y borran sus propias tareas.
- **`ia/task-manager.md`:** E1 🟢 con la evidencia (newman local 22/22, prod `Public` 4/4; SoapUI local 79/79, prod `Public` 10/10). El paso 6 de pendientes se cerró y se aclaró que solo falta mostrar las suites en el video. Se actualizó la revisión del gateway a `00005-d64`.
- **Sin token del usuario:** no se ejecutó la corrida completa; queda como opcional y reproducible en dos comandos.

## 47. Enlace del video

**Prompt**
> enlace del video https://drive.google.com/file/d/1oC1oyJ_uBAEmQNobdE7TvYWkFn_936DA/view?usp=drive_link

**Resultado:** el enlace de Google Drive quedó en `video/README.md`. En el plan, E2 pasó a 🟢 y el paso del video a ✅. Al comprobarlo sin sesión, Drive respondió 401: el archivo todavía no se comparte con "cualquier persona con el enlace".

## 48. Pausas y hora de fin

**Prompt**
> paso 2

**Resultado:** el agente preguntó y el candidato respondió que no hubo pausas y que el fin es "ahora" (16:34).
- **`ia/log.md`:** Pausas = ninguna (grabación continua de 14:22:46 a ~16:24:54) y Fin = 16:34.
- **Plan:** se actualizaron E3 y el paso 9.

## 49. Análisis de pendientes

**Prompt**
> analiza pendientes

**Resultado:** revisión a las 16:34.
- **Tests:** Go `go vet` + `go test` en verde, gateway 41/41, front 31/31 y Spectral sin errores.
- **Video:** el enlace de Drive ya abre sin sesión.
- **Git:** un commit local sin push (`7c9be7e`, con `video/README.md`, SoapUI, story 3.2, T14 y documentación) y en staging `ia/log.md`, el plan y la bitácora.
- **Pendiente para la entrega:** push, zip con la raíz exacta (sin el PDF, `firestore-debug.log`, `.firebase/` ni el `.mp4`) y correo.
- **Cosmético:** las casillas del plan (§6 y §8) están desactualizadas, las 7 stories siguen en "Review", no existe `sources/docs/adr/` (estaba en el plan, no en el examen) y la bitácora tiene dos entradas #31.

## 50. Ajustes cosméticos antes de la entrega

**Prompt**
> (lista pegada de la entrada #49: casillas del plan, stories en Review, `sources/docs/adr/` y la entrada #31 duplicada)

**Resultado:**
- **Casillas del plan:** se marcaron todas las de las fases y del checklist final que ya estaban hechas, con la evidencia. Quedan abiertas solo el push final, el zip, el correo y la "raíz exacta", que se cumple en el zip. Se anotaron dos desviaciones: no se usó `npx bmad-method install` y la prueba manual de la UI se hizo directamente en producción.
- **Stories BMad:** las 7 pasaron de Review a Done. Cada una tiene una sección "Cierre" con la evidencia de cómo se resolvió lo que había quedado pendiente; los registros de Dev y QA originales no se tocaron.
- **`sources/docs/adr/`:** se quitó del plan (checklist y árbol), porque el examen no lo pide.
- **Bitácora:** la primera entrada #31 ("Actualizar la bitácora") pasó a ser 30b. Se mantuvo el #31 de `/ia` porque `ia/log.md` lo cita.

## 51. Confirmar el uso de MCP

**Prompt**
> ia/mcp/README.md dice que no se usó ningún servidor MCP; esta sesión tampoco usó ninguno. Solo faltaría que confirmes lo de la otra sesión.

**Resultado:** se verificaron las dos herramientas y ninguna sesión del proyecto invocó MCP.
- **Claude Code:** 5 transcripts, 550 llamadas a herramientas, **0** con nombre `mcp__*`; `mcpServers` vacío en la configuración global y en la del proyecto.
- **OpenCode:** 3 sesiones del proyecto en `opencode.db`; **0** llamadas MCP. `mui-mcp` (2 herramientas) y `ppm-doc` (4) estaban conectados desde el arranque, pero no se usaron.
- **`ia/mcp/README.md`:** pendiente cerrado con la evidencia de ambas herramientas y sus conteos.
- **`ia/mcp/opencode.mcp.json`:** configuración saneada (nombres y comandos públicos, sin tokens, correos ni URLs).
- **Plan:** E3 y el paso 2 de pendientes quedaron sin el "confirmar MCP".
- **Seguridad:** la configuración global de OpenCode contiene credenciales de JIRA en `environment`; no se copiaron al repositorio ni a la evidencia.

## 52. Listar pendientes

**Prompt**
> lista pendientes

**Resultado:** revisión a las 16:38.
- **Hallazgo nuevo:** otra sesión agregó `ia/mcp/opencode.mcp.json` y actualizó `ia/mcp/README.md`. OpenCode tenía 2 servidores MCP disponibles (`mui-mcp` y `ppm-doc`) y no invocó ninguno. Se revisó el archivo: no tiene secretos, solo los nombres de las variables de entorno omitidas. En el plan, E3 quedó sin pendientes de MCP.
- **Queda:** commit y push (1 commit local sin subir y cambios en staging), zip con la raíz exacta y correo de entrega.

## 53. Actualizar el README raíz

**Prompt**
> actualiza el readme

**Resultado:** se puso `readme.md` al día con el estado real de la entrega.
- **Intro:** ahora dice API REST + endpoint GraphQL adicional.
- **Estado del despliegue:** revisiones `task-manager-go-00005-t7g` y `task-manager-gateway-00005-d64`; se quitó el "falta la prueba real de login" porque ya se completó, y se añadió el enlace a `video/README.md`.
- **Nueva subsección de colecciones:** Postman/SoapUI cubren las 10 operaciones REST; en local no requieren token, en prod corre `Public` sin sesión y la corrida completa queda opcional (requiere un Firebase ID token), con los comandos en `oas/README.md`.
- **Despliegue:** se corrigieron las revisiones, que seguían en `00003`/`00002`.
