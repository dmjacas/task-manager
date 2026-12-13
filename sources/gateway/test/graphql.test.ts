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
  lastQuery?: ListQuery;

  async list(user: UserIdentity, query: ListQuery) {
    this.lastUser = user;
    this.lastQuery = query;
    return {
      items: [...this.items.values()].slice(0, query.limit),
      nextCursor: query.cursor === undefined ? "cursor-2" : null,
      hasMore: query.cursor === undefined,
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
    return { ...task, ...input };
  }

  async complete(_user: UserIdentity, id: string) {
    const task = this.items.get(id);
    if (!task) throw ApiProblem.notFound("Task not found");
    return { ...task, status: "completed" as const, completedAt: "2026-12-13T13:00:00.000Z" };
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

describe("GraphQL /graphql", () => {
  let app: FastifyInstance;
  let service: FakeTaskService;
  const auth = { authorization: "Bearer local-dev-token" };

  beforeAll(async () => {
    service = new FakeTaskService();
    app = await buildApp({ config: config(), taskService: service, logger: false });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("requires the same Bearer token as REST", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      payload: { query: "{ me { id } }" },
    });
    expect(response.statusCode).toBe(401);
    expect(response.headers["content-type"]).toContain("application/problem+json");
  });

  it("resolves me from the verified identity", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: auth,
      payload: { query: "{ me { id email name } }" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: { me: { id: "local-dev", email: "local-dev@example.com", name: "Local Dev" } },
    });
  });

  it("returns a task page and forwards cursor and limit", async () => {
    await service.create({ id: "local-dev", email: "", name: "", picture: "" }, { title: "Primera" });
    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: auth,
      payload: {
        query: `query Page($limit: Int, $cursor: String) {
          tasks(limit: $limit, cursor: $cursor) {
            items { id title status createdAt completedAt }
            nextCursor
            hasMore
          }
        }`,
        variables: { limit: 5, cursor: "abc" },
      },
    });
    expect(response.statusCode).toBe(200);
    expect(service.lastQuery).toEqual({ limit: 5, cursor: "abc" });
    expect(response.json()).toMatchObject({
      data: {
        tasks: {
          items: [{ id: VALID_ID, title: "Primera", status: "pending", completedAt: null }],
          hasMore: false,
        },
      },
    });
  });

  it("applies the OAS rules to GraphQL arguments", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: auth,
      payload: { query: "{ tasks(limit: 99) { hasMore } }" },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toBeNull();
    expect(body.errors[0].extensions).toMatchObject({ status: 422, title: "Validation error" });
    expect(body.errors[0].extensions.errors).toContainEqual(
      expect.objectContaining({ field: "limit" }),
    );
  });

  it("maps not-found to a GraphQL error with the REST status", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: auth,
      payload: { query: '{ task(id: "01J8ZZZZZZZZZZZZZZZZZZZZZY") { id } }' },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().errors[0].extensions).toMatchObject({ status: 404 });
  });

  it("rejects an id that violates the ULID contract", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: auth,
      payload: { query: '{ task(id: "not-a-ulid") { id } }' },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().errors[0].extensions).toMatchObject({ status: 422 });
  });

  it("rejects malformed GraphQL documents before execution", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/graphql",
      headers: auth,
      payload: { query: "{ tasks { " },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().errors[0]).toHaveProperty("message");
  });
});
