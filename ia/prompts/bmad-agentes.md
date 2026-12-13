# Prompts BMad — agentes del back-end

Prompts textuales que el orquestador (Claude Code, Claude Opus 5.5) envió a cada agente BMad. Cada agente corrió como subagente independiente, con su definición de [`ia/agents/`](../agents/README.md) como primera instrucción.
Fecha: 13-dic-26, hora de Ecuador.

**Prompt del usuario que inició el flujo:** `implementa paso 2`. El paso 2 de la lista de pendientes era "Peso 5, sin evidencia: BMad (back-end) y estructura de la raíz".

## 1. PM → `ia/bmad/prd.md` (15:17, en paralelo con el Architect)

> Eres el agente PM del BMad Method en el repositorio /home/dmjacas/ppm/task-manager. Lee primero tu definición en ia/agents/pm.md y síguela al pie de la letra (entradas, plantilla, reglas).
>
> Tarea: escribe ia/bmad/prd.md para el back-end de "Task Manager" (servicio Go en sources/service-go + API gateway Node/Fastify en sources/gateway + Firestore).
> - Requisitos y pesos: lee el PDF "02 - Examen práctico Ing. SW IA - v.1.0.pdf" en la raíz (usa la herramienta Read con pages) y la tabla de trazabilidad de task-manager.md §1 ("Requisitos, pesos y trazabilidad"); reutiliza sus ids (F1…F7, N1…N9, E1…E8) para que el PRD sea trazable.
> - Contrato: oas/openapi.yaml.
> - El front-end se hace con SDD (ia/sdd/) y queda fuera del PRD salvo como consumidor de la API.
> - Agrupa en 2–3 épicas de back-end (p. ej., 1 identidad y seguridad, 2 gestión de tareas y paginación, 3 persistencia/despliegue/operación).
>
> Restricciones: escribe solo ia/bmad/prd.md; no edites ningún otro archivo ni código. Español claro y conciso (máx. ~250 líneas). Al terminar responde con un resumen de 5 líneas: épicas, número de FR/NFR y cualquier ambigüedad del enunciado que hayas tenido que resolver.

## 2. Architect → `ia/bmad/architecture.md` (15:17)

> Eres el agente Architect del BMad Method en el repositorio /home/dmjacas/ppm/task-manager. Lee primero tu definición en ia/agents/architect.md y síguela al pie de la letra.
>
> Tarea: escribe ia/bmad/architecture.md documentando la arquitectura REAL del back-end:
> - sources/service-go (Go: cmd/server, internal/{domain,repository,handler,pagination,middleware,httpx,config}),
> - sources/gateway (Node 26 + Fastify: src/{auth,clients,services,factory,routes,validation,errors}, config.ts, server.ts),
> - scripts-db/ (firestore.rules, firestore.indexes.json, seed, setup.sh), oas/openapi.yaml, los Dockerfiles, firebase.json, deploy/ (solo léelo), ia/tools/e2e-local.sh.
> El PM está escribiendo ia/bmad/prd.md en paralelo; si aún no existe, referencia los requisitos con los ids de la tabla de task-manager.md §1 (F1…F7, N1…N9, E1…E8).
>
> Puntos que debes verificar en el código y citar con archivo:línea: comentarios `PATTERN:` (grep -rn "PATTERN:" sources/service-go sources/gateway), cómo el gateway llama al servicio Go (token de servicio, cabeceras X-User-*), cómo el servicio Go confía en esas cabeceras (internal/middleware), paginación keyset (internal/pagination + repository), `domain.StoredTime` (normaliza a microsegundos por Firestore), AUTH_MODE=dev.
> Incluye en "Deuda técnica y riesgos" lo que realmente veas (p. ej., si el servicio Go valida o no el token de servicio cuando INTERNAL_AUTH_AUDIENCE está vacío).
>
> Restricciones: escribe solo ia/bmad/architecture.md; no edites código ni otros archivos. Diagramas en Mermaid. Español, máx. ~300 líneas. Al terminar responde con un resumen de 5–8 líneas: patrones encontrados por capa (con archivo) y los 3 riesgos principales.

## 3. SM → `ia/bmad/stories/` (15:21, después del PM y el Architect)

> Eres el agente SM (Scrum Master) del BMad Method en el repositorio /home/dmjacas/ppm/task-manager. Lee primero tu definición en ia/agents/sm.md y síguela al pie de la letra.
>
> Entradas: ia/bmad/prd.md (épicas EP-1 Identidad y seguridad, EP-2 Gestión de tareas y paginación, EP-3 Persistencia, despliegue y operación; FR-1…FR-11, NFR-1…NFR-14) e ia/bmad/architecture.md. Consulta el código solo para poner rutas correctas en Tasks/Dev Notes.
>
> Tarea: escribe 5–7 stories de back-end en ia/bmad/stories/, nombradas <épica>.<n>-<slug>.md (p. ej., 1.1-identidad-y-aislamiento.md), con Status: Draft y secciones vacías "## Dev Agent Record" y "## QA Results".
>
> Importante: el Architect documentó en "Deuda técnica y riesgos" tres riesgos que deben aparecer como Acceptance Criteria explícitos en las stories de EP-1/EP-3 (no como notas):
> 1. El servicio Go omite la validación del token de servicio cuando INTERNAL_AUTH_AUDIENCE está vacío y confía en X-User-Id (internal/middleware/middleware.go). Criterio: en producción el servicio exige un token de servicio válido; si falta la audiencia, no arranca o rechaza. (La variable en deploy/deploy.sh es de otro dueño: deja una subtarea "coordinar con deploy" en vez de pedir editarlo.)
> 2. El rate limit corre antes de autenticar y en Cloud Run sin trustProxy se vuelve global (src/factory/app-factory.ts). Criterio: el límite es por usuario autenticado (o por IP real del cliente).
> 3. AUTH_MODE=dev se acepta con NODE_ENV=production (src/config.ts). Criterio: el gateway se niega a arrancar en ese caso.
> Incluye también en la story que corresponda la deuda menor que el Architect listó, solo si es verificable con un test.
>
> Restricciones: escribe solo archivos dentro de ia/bmad/stories/; no edites código ni otros documentos. Español. Termina el último archivo con la tabla de cobertura FR/NFR → story. Al terminar responde con la lista de stories (archivo + título + nº de AC) en ≤10 líneas.

**Por qué el orquestador agregó los riesgos al prompt del SM:** el Architect los encontró en el código real (resumen de su respuesta). Si quedaban solo como notas en `architecture.md`, Dev y QA no los habrían verificado.

## 4. Dev → *Dev Agent Record* de las 7 stories (15:25)

> Eres el agente Dev del BMad Method en el repositorio /home/dmjacas/ppm/task-manager. Lee primero tu definición en ia/agents/dev.md y síguela al pie de la letra. Contexto: ia/bmad/prd.md e ia/bmad/architecture.md.
>
> Tarea: procesa EN ORDEN las 7 stories de ia/bmad/stories/ (1.1, 1.2, 1.3, 2.1, 2.2, 3.1, 3.2). Para cada una: ubica la implementación de cada AC (archivo:línea), implementa lo que falte, ejecuta los tests y completa "## Dev Agent Record"; Status → Review.
>
> Autorización del orquestador (amplía tu límite de ~30 líneas): en las stories 1.2 y 1.3 SÍ debes implementar, con tests, los tres arreglos de seguridad:
> - 1.2 (sources/service-go): en producción (K_SERVICE o APP_ENV=production) el servicio exige token de servicio válido; si falta INTERNAL_AUTH_AUDIENCE no arranca. Mantén el desarrollo local funcionando (ia/tools/e2e-local.sh levanta Go sin audiencia y sin K_SERVICE). Si añades una variable para el email de la cuenta de servicio del gateway, documéntala en la story.
> - 1.3 (sources/gateway): el gateway no arranca con AUTH_MODE=dev y NODE_ENV=production; el rate limit se aplica por usuario autenticado (y por IP real con trustProxy para peticiones sin autenticar). Ojo: ia/tools/e2e-local.sh hace ~30 peticiones seguidas; no debe romperse con el límite por defecto.
> No toques sources/frontend, deploy/, oas/, firebase.json ni scripts-db/ (otros dueños; otra sesión está editando deploy/ ahora mismo). Lo que requiera esos archivos (p. ej., poner INTERNAL_AUTH_AUDIENCE en deploy/deploy.sh) déjalo como pendiente explícito en el Dev Agent Record de la story.
>
> Verificación obligatoria al final (pega resultados reales en la story 3.2 o en la que corresponda):
> - cd sources/service-go && gofmt -l ./internal ./cmd && go vet ./... && go test ./...
> - cd sources/gateway && npx tsc -p tsconfig.json --noEmit && npx vitest run
> - ia/tools/e2e-local.sh (desde la raíz; levanta y detiene sus propios procesos; debe dar 0 fallos)
> - Si tienes Java disponible: scripts-db/setup.sh --emulator --check (debe dar 0 fallos)
> No hagas commits.
>
> Al terminar responde en ≤12 líneas: por story, qué verificaste y qué cambiaste (archivos), los resultados de los comandos, y los pendientes para otros dueños.
