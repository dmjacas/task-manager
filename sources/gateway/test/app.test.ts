import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/factory/app-factory.js";
import { loadConfig, type GatewayConfig } from "../src/config.js";
import { ApiProblem } from "../src/errors/problem.js";
import type {
  CreateTaskInput,
  ListQuery,
  PatchTaskInput,
  Task,
  TaskService,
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

  it("exposes health without auth", async () => {
    const response = await app.inject({ method: "GET", url: "/healthz" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });

  it("rejects anonymous requests with problem+json", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/tasks" });
    expect(response.statusCode).toBe(401);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.json()).toMatchObject({ status: 401, title: "Unauthorized" });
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

  it("returns problem+json for unknown routes", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/nope" });
    expect(response.statusCode).toBe(404);
    expect(response.json().title).toBe("Not found");
  });
});

describe("rate limiting", () => {
  it("returns an RFC 9457 response when exceeded", async () => {
    const app = await buildApp({
      config: config({ rateLimitMax: 2 }),
      taskService: new FakeTaskService(),
      logger: false,
    });
    await app.ready();
    const auth = { authorization: "Bearer local-dev-token" };
    await app.inject({ method: "GET", url: "/healthz" });
    await app.inject({ method: "GET", url: "/healthz" });
    const response = await app.inject({ method: "GET", url: "/healthz" });
    expect(response.statusCode).toBe(429);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.json().status).toBe(429);
    await app.close();
  });
});
