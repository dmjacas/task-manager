import { toTask, toTaskPage } from "@/lib/api/task-adapter";
import type {
  CreateTaskInput,
  MeDTO,
  ProblemDetails,
  Task,
  TaskDTO,
  TaskListDTO,
  TaskPage,
  TaskStats,
} from "@/lib/types/task";

export type TokenProvider = (forceRefresh?: boolean) => Promise<string | null>;

export class ApiError extends Error {
  readonly status: number;
  readonly problem?: ProblemDetails;

  constructor(status: number, message: string, problem?: ProblemDetails) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.problem = problem;
  }

  get fieldErrors() {
    return this.problem?.errors ?? [];
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * PATTERN: Facade — the UI calls list/create/complete/remove. Token refresh,
 * HTTP, problem+json parsing, retries and DTO adaptation stay hidden here.
 */
export class TaskApiClient {
  constructor(
    private readonly baseUrl: string,
    private readonly getToken: TokenProvider,
    private readonly timeoutMs = 15_000,
  ) {}

  async list(limit = 10, cursor: string | null = null): Promise<TaskPage> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set("cursor", cursor);
    const dto = await this.request<TaskListDTO>(`/api/v1/tasks?${params.toString()}`);
    return toTaskPage(dto);
  }

  async create(input: CreateTaskInput): Promise<Task> {
    const dto = await this.request<TaskDTO>("/api/v1/tasks", {
      method: "POST",
      body: {
        title: input.title,
        description: input.description,
      },
    });
    return toTask(dto);
  }

  async complete(id: string): Promise<Task> {
    const dto = await this.request<TaskDTO>(`/api/v1/tasks/${encodeURIComponent(id)}/complete`, {
      method: "POST",
    });
    return toTask(dto);
  }

  async remove(id: string): Promise<void> {
    await this.request<void>(`/api/v1/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  /** Totals for all the user's tasks; the list only holds the pages loaded so far. */
  async stats(): Promise<TaskStats> {
    return this.request<TaskStats>("/api/v1/tasks/stats");
  }

  async me(): Promise<MeDTO> {
    return this.request<MeDTO>("/api/v1/me");
  }

  private async request<T>(
    path: string,
    options: RequestOptions = {},
    allowRetry = true,
    tokenOverride?: string,
  ): Promise<T> {
    const token = tokenOverride ?? (await this.getToken(false));
    if (!token) {
      throw new ApiError(401, "No hay sesión activa");
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    };
    if (options.body !== undefined) headers["Content-Type"] = "application/json";

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: options.method ?? "GET",
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: options.signal ?? AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      if ((error as Error).name === "TimeoutError") {
        throw new ApiError(0, "El servidor tardó demasiado en responder");
      }
      throw new ApiError(0, "No se pudo conectar con el servidor");
    }

    // Expired token: refresh once and retry, as required by the risk plan.
    if (response.status === 401 && allowRetry) {
      const refreshed = await this.getToken(true);
      if (refreshed && refreshed !== token) {
        return this.request<T>(path, options, false, refreshed);
      }
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }

    if (!response.ok) {
      const problem = isProblem(payload) ? payload : undefined;
      const message =
        problem?.detail ??
        problem?.title ??
        `La solicitud falló con el código ${response.status}`;
      throw new ApiError(response.status, message, problem);
    }

    return payload as T;
  }
}

function isProblem(value: unknown): value is ProblemDetails {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.status === "number" || typeof candidate.title === "string";
}

export function createTaskApiClient(getToken: TokenProvider): TaskApiClient {
  const baseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8081").replace(/\/+$/, "");
  return new TaskApiClient(baseUrl, getToken);
}
