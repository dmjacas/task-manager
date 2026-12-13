// Genera la colección Postman v2.1 y los entornos a partir de las operaciones de oas/openapi.yaml.
// Uso: node oas/postman/build-collection.mjs   (escribe los .json junto a este archivo)
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const json = { key: "Content-Type", value: "application/json" };
const bearer = { type: "bearer", bearer: [{ key: "token", value: "{{token}}", type: "string" }] };
const noauth = { type: "noauth" };

const url = (path, query = []) => ({
  raw: `{{baseUrl}}${path}${query.length ? "?" + query.map((q) => `${q.key}=${q.value}`).join("&") : ""}`,
  host: ["{{baseUrl}}"],
  path: path.replace(/^\//, "").split("/"),
  ...(query.length ? { query } : {}),
});

const req = (name, method, path, { body, query, auth, headers = [], tests, operationId }) => ({
  name,
  request: {
    method,
    header: body ? [json, ...headers] : headers,
    ...(auth ? { auth } : {}),
    url: url(path, query),
    ...(body ? { body: { mode: "raw", raw: JSON.stringify(body, null, 2) } } : {}),
    description: operationId ? `OAS operationId: \`${operationId}\`` : undefined,
  },
  event: [{ listen: "test", script: { type: "text/javascript", exec: tests.trim().split("\n").map((l) => l.trim()) } }],
});

const problem = (status) => `
pm.test("status ${status}", () => pm.response.to.have.status(${status}));
pm.test("problem+json (RFC 9457)", () => {
  pm.expect(pm.response.headers.get("Content-Type")).to.include("application/problem+json");
  const b = pm.response.json();
  pm.expect(b).to.include.keys("type", "title", "status");
  pm.expect(b.status).to.eql(${status});
});`;

const taskShape = `
const t = pm.response.json();
pm.test("Task cumple el schema del OAS", () => {
  pm.expect(t).to.have.all.keys("id", "title", "description", "status", "createdAt", "completedAt");
  pm.expect(t.id).to.match(/^[0-9A-HJKMNP-TV-Z]{26}$/);
  pm.expect(["pending", "completed"]).to.include(t.status);
  pm.expect(new Date(t.createdAt).toISOString()).to.be.a("string");
});`;

const collection = {
  info: {
    name: "Task Manager API",
    description:
      "Colección construida desde `oas/openapi.yaml` (OpenAPI 3.1). Las carpetas se ejecutan en orden: " +
      "la de tareas crea dos tareas, recorre la segunda (get, patch, página 1 y página 2 por cursor, complete idempotente) y borra ambas.\n\n" +
      "- `Public`: no requiere token, se puede correr contra producción sin sesión.\n" +
      "- `Tasks lifecycle` y `Validation`: requieren `token` (Firebase ID token en prod, `local-dev-token` en local con `AUTH_MODE=dev`).",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  auth: bearer,
  variable: [{ key: "taskId", value: "" }, { key: "prevTaskId", value: "" }, { key: "cursor", value: "" }, { key: "completedAt", value: "" }],
  item: [
    {
      name: "Public",
      description: "Sonda de salud y rechazo sin credenciales válidas.",
      item: [
        req("GET /health", "GET", "/health", {
          auth: noauth,
          operationId: "getPublicHealth",
          tests: `
            pm.test("status 200", () => pm.response.to.have.status(200));
            pm.test("body {status: ok}", () => pm.expect(pm.response.json()).to.eql({ status: "ok" }));`,
        }),
        req("GET /tasks sin token -> 401", "GET", "/api/v1/tasks", { auth: noauth, operationId: "listTasks", tests: problem(401) }),
        req("GET /tasks token inválido -> 401", "GET", "/api/v1/tasks", {
          auth: { type: "bearer", bearer: [{ key: "token", value: "not-a-jwt", type: "string" }] },
          operationId: "listTasks",
          tests: problem(401),
        }),
        req("GET /tasks local-dev-token -> 401 en prod", "GET", "/api/v1/tasks", {
          auth: { type: "bearer", bearer: [{ key: "token", value: "local-dev-token", type: "string" }] },
          operationId: "listTasks",
          tests: `
            if (pm.environment.get("env") !== "prod") { pm.test("solo aplica en prod (skip)", () => {}); return; }
            ${problem(401)}`,
        }),
      ],
    },
    {
      name: "Tasks lifecycle",
      item: [
        req("GET /me", "GET", "/api/v1/me", {
          operationId: "getMe",
          tests: `
            pm.test("status 200", () => pm.response.to.have.status(200));
            pm.test("perfil con nombre y correo", () => {
              const b = pm.response.json();
              pm.expect(b).to.have.all.keys("id", "name", "email", "picture");
              pm.expect(b.email).to.include("@");
            });`,
        }),
        req("POST /tasks (previa, para paginar)", "POST", "/api/v1/tasks", {
          operationId: "createTask",
          body: { title: "Postman previa {{$timestamp}}" },
          tests: `
            pm.test("status 201", () => pm.response.to.have.status(201));
            pm.collectionVariables.set("prevTaskId", pm.response.json().id);`,
        }),
        req("POST /tasks", "POST", "/api/v1/tasks", {
          operationId: "createTask",
          body: { title: "Postman {{$timestamp}}", description: "Creada por la colección Postman" },
          tests: `
            pm.test("status 201", () => pm.response.to.have.status(201));
            ${taskShape}
            pm.test("pending, sin completedAt", () => { pm.expect(t.status).to.eql("pending"); pm.expect(t.completedAt).to.eql(null); });
            pm.test("Location apunta a la tarea", () => pm.expect(pm.response.headers.get("Location")).to.include(t.id));
            pm.collectionVariables.set("taskId", t.id);`,
        }),
        req("GET /tasks/stats", "GET", "/api/v1/tasks/stats", {
          operationId: "getTaskStats",
          tests: `
            pm.test("status 200", () => pm.response.to.have.status(200));
            const s = pm.response.json();
            pm.test("TaskStats: total, pending, completed", () => pm.expect(s).to.have.all.keys("total", "pending", "completed"));
            pm.test("total = pending + completed", () => pm.expect(s.total).to.eql(s.pending + s.completed));
            pm.test("cuenta al menos las 2 tareas creadas", () => pm.expect(s.pending).to.be.at.least(2));`,
        }),
        req("GET /tasks/{id}", "GET", "/api/v1/tasks/{{taskId}}", {
          operationId: "getTask",
          tests: `
            pm.test("status 200", () => pm.response.to.have.status(200));
            ${taskShape}
            pm.test("es la tarea creada", () => pm.expect(t.id).to.eql(pm.collectionVariables.get("taskId")));`,
        }),
        req("PATCH /tasks/{id}", "PATCH", "/api/v1/tasks/{{taskId}}", {
          operationId: "updateTask",
          body: { title: "Postman editada" },
          tests: `
            pm.test("status 200", () => pm.response.to.have.status(200));
            ${taskShape}
            pm.test("título actualizado", () => pm.expect(t.title).to.eql("Postman editada"));`,
        }),
        req("GET /tasks?limit=1 (más reciente primero)", "GET", "/api/v1/tasks", {
          operationId: "listTasks",
          query: [{ key: "limit", value: "1" }],
          tests: `
            pm.test("status 200", () => pm.response.to.have.status(200));
            const b = pm.response.json();
            pm.test("TaskList: items, nextCursor, hasMore", () => pm.expect(b).to.have.all.keys("items", "nextCursor", "hasMore"));
            pm.test("respeta limit", () => pm.expect(b.items.length).to.eql(1));
            pm.test("la recién creada va primero", () => pm.expect(b.items[0].id).to.eql(pm.collectionVariables.get("taskId")));
            pm.test("hay página siguiente (hasMore + nextCursor)", () => { pm.expect(b.hasMore).to.eql(true); pm.expect(b.nextCursor).to.be.a("string"); });
            pm.collectionVariables.set("cursor", b.nextCursor);`,
        }),
        req("GET /tasks?cursor (página siguiente)", "GET", "/api/v1/tasks", {
          operationId: "listTasks",
          query: [{ key: "limit", value: "1" }, { key: "cursor", value: "{{cursor}}" }],
          tests: `
            pm.test("status 200", () => pm.response.to.have.status(200));
            const ids = pm.response.json().items.map((i) => i.id);
            pm.test("no repite la tarea de la página anterior", () => pm.expect(ids).to.not.include(pm.collectionVariables.get("taskId")));
            pm.test("trae la tarea previa (orden createdAt DESC)", () => pm.expect(ids[0]).to.eql(pm.collectionVariables.get("prevTaskId")));`,
        }),
        req("POST /tasks/{id}/complete", "POST", "/api/v1/tasks/{{taskId}}/complete", {
          operationId: "completeTask",
          tests: `
            pm.test("status 200", () => pm.response.to.have.status(200));
            ${taskShape}
            pm.test("completed con completedAt", () => { pm.expect(t.status).to.eql("completed"); pm.expect(t.completedAt).to.be.a("string"); });
            pm.collectionVariables.set("completedAt", t.completedAt);`,
        }),
        req("POST /tasks/{id}/complete (idempotente)", "POST", "/api/v1/tasks/{{taskId}}/complete", {
          operationId: "completeTask",
          tests: `
            pm.test("status 200", () => pm.response.to.have.status(200));
            pm.test("conserva el completedAt original", () => pm.expect(pm.response.json().completedAt).to.eql(pm.collectionVariables.get("completedAt")));`,
        }),
        req("DELETE /tasks/{id}", "DELETE", "/api/v1/tasks/{{taskId}}", {
          operationId: "deleteTask",
          tests: `
            pm.test("status 204", () => pm.response.to.have.status(204));
            pm.test("sin cuerpo", () => pm.expect(pm.response.text()).to.eql(""));`,
        }),
        req("GET /tasks/{id} tras borrar -> 404", "GET", "/api/v1/tasks/{{taskId}}", { operationId: "getTask", tests: problem(404) }),
        req("DELETE /tasks/{id} (previa)", "DELETE", "/api/v1/tasks/{{prevTaskId}}", {
          operationId: "deleteTask",
          tests: `pm.test("status 204", () => pm.response.to.have.status(204));`,
        }),
      ],
    },
    {
      name: "Validation",
      description: "Rechazos del validador OAS del gateway (422 problem+json).",
      item: [
        req("POST /tasks título vacío -> 422", "POST", "/api/v1/tasks", { operationId: "createTask", body: { title: "   " }, tests: problem(422) }),
        req("POST /tasks título > 120 -> 422", "POST", "/api/v1/tasks", {
          operationId: "createTask",
          body: { title: "x".repeat(121) },
          tests: problem(422),
        }),
        req("POST /tasks campo desconocido -> 422", "POST", "/api/v1/tasks", {
          operationId: "createTask",
          body: { title: "ok", status: "completed" },
          tests: problem(422),
        }),
        req("GET /tasks?limit=51 -> 422", "GET", "/api/v1/tasks", {
          operationId: "listTasks",
          query: [{ key: "limit", value: "51" }],
          tests: problem(422),
        }),
        req("GET /tasks/{id} id inválido -> 422", "GET", "/api/v1/tasks/no-es-ulid", { operationId: "getTask", tests: problem(422) }),
      ],
    },
  ],
};

const env = (name, values) => ({
  name,
  values: Object.entries(values).map(([key, value]) => ({ key, value, type: key === "token" ? "secret" : "default", enabled: true })),
  _postman_variable_scope: "environment",
});

writeFileSync(join(here, "task-manager.postman_collection.json"), JSON.stringify(collection, null, 2) + "\n");
writeFileSync(
  join(here, "local.postman_environment.json"),
  JSON.stringify(env("Task Manager - local", { env: "local", baseUrl: "http://localhost:18081", token: "local-dev-token" }), null, 2) + "\n",
);
writeFileSync(
  join(here, "prod.postman_environment.json"),
  JSON.stringify(
    env("Task Manager - prod", { env: "prod", baseUrl: "https://task-manager-gateway-nccnu3pt6a-rj.a.run.app", token: "" }),
    null,
    2,
  ) + "\n",
);
console.log("ok");
