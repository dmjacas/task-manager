import { GoogleAuth, type IdTokenClient } from "google-auth-library";
import type { GatewayConfig } from "../config.js";
import { ApiProblem, isProblemBody } from "../errors/problem.js";
import { requestContext } from "../request-context.js";
import type {
  CreateTaskInput,
  ListQuery,
  PatchTaskInput,
  Task,
  TaskApi,
  TaskList,
  TaskStats,
  UserIdentity,
} from "../types.js";

/**
 * PATTERN: Adapter — adapts the public gateway contract to the internal Go
 * service contract, including identity headers and service-to-service auth.
 */
export class GoTaskClient implements TaskApi {
  private readonly baseUrl: string;
  private readonly audience: string;
  private readonly timeoutMs: number;
  private readonly auth = new GoogleAuth();
  private readonly tokenClients = new Map<string, IdTokenClient>();

  constructor(config: Pick<GatewayConfig, "goServiceUrl" | "goServiceAudience" | "requestTimeoutMs">) {
    this.baseUrl = config.goServiceUrl.replace(/\/+$/, "");
    this.audience = config.goServiceAudience;
    this.timeoutMs = config.requestTimeoutMs;
  }

  async list(user: UserIdentity, query: ListQuery): Promise<TaskList> {
    const params = new URLSearchParams({ limit: String(query.limit) });
    if (query.cursor) params.set("cursor", query.cursor);
    return this.call<TaskList>(user, "GET", `/api/v1/tasks?${params.toString()}`);
  }

  async create(user: UserIdentity, input: CreateTaskInput): Promise<Task> {
    return this.call<Task>(user, "POST", "/api/v1/tasks", input);
  }

  async get(user: UserIdentity, id: string): Promise<Task> {
    return this.call<Task>(user, "GET", `/api/v1/tasks/${encodeURIComponent(id)}`);
  }

  async patch(user: UserIdentity, id: string, input: PatchTaskInput): Promise<Task> {
    return this.call<Task>(user, "PATCH", `/api/v1/tasks/${encodeURIComponent(id)}`, input);
  }

  async complete(user: UserIdentity, id: string): Promise<Task> {
    return this.call<Task>(user, "POST", `/api/v1/tasks/${encodeURIComponent(id)}/complete`);
  }

  async remove(user: UserIdentity, id: string): Promise<void> {
    await this.call<void>(user, "DELETE", `/api/v1/tasks/${encodeURIComponent(id)}`);
  }

  async stats(user: UserIdentity): Promise<TaskStats> {
    return this.call<TaskStats>(user, "GET", "/api/v1/tasks/stats");
  }

  private async serviceHeaders(): Promise<Record<string, string>> {
    if (!this.audience) return {};
    let client = this.tokenClients.get(this.audience);
    if (!client) {
      client = await this.auth.getIdTokenClient(this.audience);
      this.tokenClients.set(this.audience, client);
    }
    const headers = await client.getRequestHeaders(this.audience);
    const authorization = headers.get("authorization") ?? headers.get("Authorization");
    return authorization ? { Authorization: authorization } : {};
  }

  private async call<T>(user: UserIdentity, method: string, path: string, body?: unknown): Promise<T> {
    let headers: Record<string, string> = {
      "X-User-Id": user.id,
      "X-User-Email": user.email,
      "X-User-Name": encodeURIComponent(user.name),
      "X-User-Picture": user.picture,
      // Same id as the gateway log line, so both services can be correlated.
      "X-Request-Id": requestContext.getStore()?.requestId ?? crypto.randomUUID(),
    };
    try {
      headers = { ...headers, ...(await this.serviceHeaders()) };
    } catch (error) {
      throw ApiProblem.unavailable(`Cannot obtain service identity: ${(error as Error).message}`, path);
    }
    if (body !== undefined) headers["Content-Type"] = "application/json";

    let response: Response;
    try {
      response = await fetch(this.baseUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw ApiProblem.unavailable(`Task service request failed: ${(error as Error).message}`, path);
    }

    if (response.status === 204) return undefined as T;

    const text = await response.text();
    let parsed: unknown = undefined;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        if (!response.ok) throw ApiProblem.badGateway("Task service returned non-JSON error", path);
      }
    }

    if (!response.ok) {
      throw mapUpstreamProblem(response.status, parsed, path);
    }
    return parsed as T;
  }
}

function mapUpstreamProblem(status: number, body: unknown, instance: string): ApiProblem {
  if (isProblemBody(body)) {
    return new ApiProblem(status, body.title, body.detail, {
      errors: body.errors,
      instance: body.instance ?? instance,
    });
  }
  return ApiProblem.badGateway(`Task service returned HTTP ${status}`, instance);
}
