import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { GoTaskClient } from "../src/clients/go-task-client.js";
import { TaskFacade } from "../src/services/task-facade.js";
import { buildApp } from "../src/factory/app-factory.js";
import { loadConfig, type GatewayConfig } from "../src/config.js";
import { ApiProblem } from "../src/errors/problem.js";
import type {
  CreateTaskInput,
  ListQuery,
  PatchTaskInput,
  Task,
  TaskService,
  TokenVerifier,
  UserIdentity,
} from "../src/types.js";

const VALID_ID = "01J8ZZZZZZZZZZZZZZZZZZZZZZ";

function config(overrides: Partial<GatewayConfig> = {}): GatewayConfig {
  return {
    ...loadConfig({ NODE_ENV: "test", AUTH_MODE: "dev" }),
    authMode: "dev",
    rateLimitMax: 1000,
    ...overrides,
  };
}

class FakeTaskService implements TaskService {
  readonly items = new Map<string, Task>();
  lastUser?: UserIdentity;

  async list(user: UserIdentity, query: ListQuery) {
    this.lastUser = user;
    const all = [...this.items.values()];
    return {
      items: all.slice(0, query.limit),
      nextCursor: null,
      hasMore: false,
    };
  }

  async create(user: UserIdentity, input: CreateTaskInput) {
    this.lastUser = user;
    const task: Task = {
      id: VALID_ID,
      title: input.title,
      description: input.description ?? "",
      status: "pending",
      createdAt: "2026-12-13T12:00:00.000Z",
      completedAt: null,
    };
    this.items.set(task.id, task);
    return task;
  }

  async get(_user: UserIdentity, id: string) {
    const task = this.items.get(id);
    if (!task) throw ApiProblem.notFound("Task not found");
    return task;
  }

  async patch(_user: UserIdentity, id: string, input: PatchTaskInput) {
    const task = this.items.get(id);
    if (!task) throw ApiProblem.notFound("Task not found");
    const updated = { ...task, ...input };
    this.items.set(id, updated);
    return updated;
  }

  async complete(_user: UserIdentity, id: string) {
    const task = this.items.get(id);
    if (!task) throw ApiProblem.notFound("Task not found");
    const updated: Task = { ...task, status: "completed", completedAt: "2026-12-13T13:00:00.000Z" };
    this.items.set(id, updated);
    return updated;
  }

  async remove(_user: UserIdentity, id: string) {
    if (!this.items.delete(id)) throw ApiProblem.notFound("Task not found");
  }

  async stats(_user: UserIdentity) {
    const all = [...this.items.values()];
    const completed = all.filter((t) => t.status === "completed").length;
    return { total: all.length, pending: all.length - completed, completed };
  }

  me(user: UserIdentity) {
    return user;
  }
}

describe("gateway", () => {
  let app: FastifyInstance;
  let service: FakeTaskService;

  beforeAll(async () => {
    service = new FakeTaskService();
    app = await buildApp({ config: config(), taskService: service, logger: false });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  const auth = { authorization: "Bearer local-dev-token" };

  it.each(["/health", "/healthz"])("exposes %s without auth", async (url) => {
    const response = await app.inject({ method: "GET", url });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });

  it("rejects anonymous requests with problem+json", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/tasks" });
    expect(response.statusCode).toBe(401);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.json()).toMatchObject({ status: 401, title: "Unauthorized" });
  });

  it("rejects invalid tokens and non-Bearer schemes without calling the service", async () => {
    service.lastUser = undefined;
    for (const authorization of ["Bearer x", "Basic dXNlcjpwYXNz", "Bearer ", "bearer local-dev-token"]) {
      const response = await app.inject({ method: "GET", url: "/api/v1/tasks", headers: { authorization } });
      expect(response.statusCode, authorization).toBe(401);
      expect(response.headers["content-type"]).toContain("application/problem+json");
      expect(response.json()).toMatchObject({ type: expect.any(String), title: "Unauthorized", status: 401 });
    }
    expect(service.lastUser).toBeUndefined();
  });

  it("returns /me for the authenticated user", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/me", headers: auth });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ id: "local-dev", email: "local-dev@example.com" });
  });

  it("creates and reads a task", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/tasks",
      headers: auth,
      payload: { title: "Escribir tests" },
    });
    expect(created.statusCode).toBe(201);
    expect(created.headers.location).toBe(`/api/v1/tasks/${VALID_ID}`);
    expect(created.json()).toMatchObject({ id: VALID_ID, title: "Escribir tests", status: "pending" });

    const fetched = await app.inject({ method: "GET", url: `/api/v1/tasks/${VALID_ID}`, headers: auth });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json().id).toBe(VALID_ID);
  });

  it("validates the body against the OpenAPI schema", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/tasks",
      headers: auth,
      payload: { title: "ok", unexpected: true },
    });
    expect(response.statusCode).toBe(422);
    expect(response.json().errors[0].field).toBe("unexpected");
  });

  it("rejects an empty title", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/tasks",
      headers: auth,
      payload: { title: "" },
    });
    expect(response.statusCode).toBe(422);
    expect(response.json().errors.some((e: { field: string }) => e.field === "title")).toBe(true);
  });

  it("validates pagination parameters", async () => {
    const badLimit = await app.inject({ method: "GET", url: "/api/v1/tasks?limit=99", headers: auth });
    expect(badLimit.statusCode).toBe(422);
    expect(badLimit.json().errors[0].field).toBe("limit");

    const ok = await app.inject({ method: "GET", url: "/api/v1/tasks?limit=5", headers: auth });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toMatchObject({ nextCursor: null, hasMore: false });
    expect(Array.isArray(ok.json().items)).toBe(true);

    const defaults = await app.inject({ method: "GET", url: "/api/v1/tasks", headers: auth });
    expect(defaults.statusCode).toBe(200);
    expect(service.lastUser?.id).toBe("local-dev");
  });

  it("rejects an id that is not a ULID", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/tasks/not-a-ulid", headers: auth });
    expect(response.statusCode).toBe(422);
    expect(response.json().errors[0].field).toBe("id");
  });

  it("completes idempotently and deletes", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/tasks",
      headers: auth,
      payload: { title: "Cerrar tarea" },
    });
    expect(created.statusCode).toBe(201);

    const completed = await app.inject({
      method: "POST",
      url: `/api/v1/tasks/${VALID_ID}/complete`,
      headers: auth,
    });
    expect(completed.statusCode).toBe(200);
    expect(completed.json().status).toBe("completed");

    const deleted = await app.inject({ method: "DELETE", url: `/api/v1/tasks/${VALID_ID}`, headers: auth });
    expect(deleted.statusCode).toBe(204);

    const missing = await app.inject({ method: "GET", url: `/api/v1/tasks/${VALID_ID}`, headers: auth });
    expect(missing.statusCode).toBe(404);
    expect(missing.headers["content-type"]).toContain("application/problem+json");
  });

  it("returns task stats from the service, not from the loaded page", async () => {
    service.items.clear();
    for (const [i, status] of (["pending", "completed", "pending"] as const).entries()) {
      const id = `01J8ZZZZZZZZZZZZZZZZZZZZZ${i}`;
      service.items.set(id, { id, title: "t", description: "", status, createdAt: "2026-12-13T12:00:00.000Z", completedAt: null });
    }
    const page = await app.inject({ method: "GET", url: "/api/v1/tasks?limit=1", headers: auth });
    expect(page.json().items).toHaveLength(1);

    const response = await app.inject({ method: "GET", url: "/api/v1/tasks/stats", headers: auth });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ total: 3, pending: 2, completed: 1 });

    const anonymous = await app.inject({ method: "GET", url: "/api/v1/tasks/stats" });
    expect(anonymous.statusCode).toBe(401);
    service.items.clear();
  });

  it("returns problem+json for unknown routes", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/nope" });
    expect(response.statusCode).toBe(404);
    expect(response.json().title).toBe("Not found");
  });
});

class MapVerifier implements TokenVerifier {
  async verify(token: string): Promise<UserIdentity> {
    if (!token.startsWith("token-")) throw new Error("invalid");
    const id = token.slice("token-".length);
    return { id, email: `${id}@example.com`, name: id, picture: "" };
  }
}

describe("rate limiting", () => {
  async function limitedApp(overrides: Partial<GatewayConfig> = {}) {
    const app = await buildApp({
      config: config({ rateLimitMax: 2, ...overrides }),
      verifier: new MapVerifier(),
      taskService: new FakeTaskService(),
      logger: false,
    });
    await app.ready();
    return app;
  }
  const list = (app: FastifyInstance, headers: Record<string, string>, remoteAddress = "203.0.113.7") =>
    app.inject({ method: "GET", url: "/api/v1/tasks", headers, remoteAddress });

  it("limits per authenticated user, not per IP", async () => {
    const app = await limitedApp();
    const a = { authorization: "Bearer token-alice" };
    const b = { authorization: "Bearer token-bob" };
    expect((await list(app, a)).statusCode).toBe(200);
    expect((await list(app, a)).statusCode).toBe(200);
    expect((await list(app, b)).statusCode).toBe(200); // same IP, own quota
    expect((await list(app, b)).statusCode).toBe(200);
    const response = await list(app, a);
    expect(response.statusCode).toBe(429);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.headers["retry-after"]).toBeDefined();
    expect(response.json()).toMatchObject({ status: 429, title: "Too many requests", type: expect.any(String) });
    await app.close();
  });

  it("limits unauthenticated requests by real client IP behind a trusted proxy", async () => {
    const app = await limitedApp({ trustProxy: 1 });
    const proxy = "169.254.1.1"; // Cloud Run front end = socket peer
    const from = (xff: string) => list(app, { authorization: "Bearer bad", "x-forwarded-for": xff }, proxy);
    expect((await from("198.51.100.1")).statusCode).toBe(401);
    expect((await from("198.51.100.1")).statusCode).toBe(401);
    expect((await from("198.51.100.1")).statusCode).toBe(429);
    // A different client behind the same proxy has its own quota.
    expect((await from("198.51.100.2")).statusCode).toBe(401);
    // A forged left-most entry does not help: only the hop appended by the proxy is trusted.
    expect((await from("10.9.9.9, 198.51.100.1")).statusCode).toBe(429);
    await app.close();
  });

  it("does not limit /healthz (Cloud Run probes)", async () => {
    const app = await limitedApp();
    for (let i = 0; i < 5; i++) {
      expect((await app.inject({ method: "GET", url: "/healthz" })).statusCode).toBe(200);
    }
    await app.close();
  });
});

describe("CORS", () => {
  it("only allows configured origins", async () => {
    const app = await buildApp({
      config: config({ frontendOrigins: ["http://localhost:3000", "https://app.web.app"] }),
      taskService: new FakeTaskService(),
      logger: false,
    });
    const preflight = (origin: string) =>
      app.inject({
        method: "OPTIONS",
        url: "/api/v1/tasks",
        headers: { origin, "access-control-request-method": "GET", "access-control-request-headers": "authorization" },
      });
    expect((await preflight("https://evil.example")).headers["access-control-allow-origin"]).toBeUndefined();
    expect((await preflight("http://localhost:3000")).headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect((await preflight("https://app.web.app")).headers["access-control-allow-origin"]).toBe("https://app.web.app");

    const auth = { authorization: "Bearer local-dev-token" };
    const evil = await app.inject({ method: "GET", url: "/api/v1/tasks", headers: { ...auth, origin: "https://evil.example" } });
    expect(evil.headers["access-control-allow-origin"]).toBeUndefined();
    const good = await app.inject({ method: "GET", url: "/api/v1/tasks", headers: { ...auth, origin: "http://localhost:3000" } });
    expect(good.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    await app.close();
  });
});

describe("errors", () => {
  it("hides internal error messages in 500 responses", async () => {
    const service = new FakeTaskService();
    service.list = async () => {
      throw new Error("firestore: connection string secret");
    };
    const app = await buildApp({ config: config(), taskService: service, logger: false });
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/tasks",
      headers: { authorization: "Bearer local-dev-token" },
    });
    expect(response.statusCode).toBe(500);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.body).not.toContain("secret");
    expect(response.json()).toMatchObject({ status: 500, detail: "Unexpected server error" });
    await app.close();
  });
});

describe("identity propagation to Go", () => {
  it("derives X-User-* from the verified token and forwards the X-Request-Id", async () => {
    let seen: IncomingHttpHeaders = {};
    const go = createServer((req, res) => {
      seen = req.headers;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ items: [], nextCursor: null, hasMore: false }));
    });
    await new Promise<void>((resolve) => go.listen(0, "127.0.0.1", resolve));
    const goUrl = `http://127.0.0.1:${(go.address() as AddressInfo).port}`;
    const app = await buildApp({
      config: config({ goServiceUrl: goUrl, goServiceAudience: "" }),
      verifier: new MapVerifier(),
      taskService: new TaskFacade(new GoTaskClient({ goServiceUrl: goUrl, goServiceAudience: "", requestTimeoutMs: 2_000 })),
      logger: false,
    });
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/tasks",
      headers: {
        authorization: "Bearer token-José",
        "x-user-id": "intruso",
        "x-user-email": "intruso@evil.example",
        "x-request-id": "req-e2e-1",
      },
    });
    expect(response.statusCode).toBe(200);
    expect(seen["x-user-id"]).toBe("José");
    expect(seen["x-user-email"]).toBe("José@example.com");
    expect(seen["x-user-name"]).toBe("Jos%C3%A9");
    expect(seen.authorization).toBeUndefined(); // no service audience locally
    expect(response.headers["x-request-id"]).toBe("req-e2e-1");
    expect(seen["x-request-id"]).toBe("req-e2e-1");
    await app.close();
    await new Promise((resolve) => go.close(resolve));
  });
});
