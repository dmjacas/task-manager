import type { FieldError } from "../types.js";

export interface ProblemBody {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: FieldError[];
}

const TYPE_BASE = "https://task-manager.dev/problems/";

const SLUGS: Record<number, string> = {
  400: "bad-request",
  401: "unauthorized",
  403: "forbidden",
  404: "not-found",
  409: "conflict",
  422: "validation-error",
  429: "rate-limited",
  500: "internal-error",
  502: "bad-gateway",
  503: "service-unavailable",
};

export class ApiProblem extends Error {
  readonly status: number;
  readonly title: string;
  readonly type: string;
  readonly detail?: string;
  readonly errors?: FieldError[];
  readonly instance?: string;

  constructor(status: number, title: string, detail?: string, options?: { errors?: FieldError[]; instance?: string }) {
    super(detail ?? title);
    this.name = "ApiProblem";
    this.status = status;
    this.title = title;
    this.type = TYPE_BASE + (SLUGS[status] ?? "error");
    this.detail = detail;
    this.errors = options?.errors;
    this.instance = options?.instance;
  }

  toJSON(instance?: string): ProblemBody {
    return {
      type: this.type,
      title: this.title,
      status: this.status,
      ...(this.detail ? { detail: this.detail } : {}),
      ...((instance ?? this.instance) ? { instance: instance ?? this.instance } : {}),
      ...(this.errors && this.errors.length > 0 ? { errors: this.errors } : {}),
    };
  }

  static unauthorized(detail = "Missing or invalid Firebase ID token", instance?: string): ApiProblem {
    return new ApiProblem(401, "Unauthorized", detail, { instance });
  }

  static validation(errors: FieldError[], instance?: string): ApiProblem {
    return new ApiProblem(422, "Validation error", "The request payload is invalid", { errors, instance });
  }

  static notFound(detail = "Resource not found", instance?: string): ApiProblem {
    return new ApiProblem(404, "Not found", detail, { instance });
  }

  static rateLimited(instance?: string): ApiProblem {
    return new ApiProblem(429, "Too many requests", "Rate limit exceeded", { instance });
  }

  static badGateway(detail = "The task service returned an invalid response", instance?: string): ApiProblem {
    return new ApiProblem(502, "Bad gateway", detail, { instance });
  }

  static unavailable(detail = "The task service is unavailable", instance?: string): ApiProblem {
    return new ApiProblem(503, "Service unavailable", detail, { instance });
  }

  static internal(detail = "Unexpected server error", instance?: string): ApiProblem {
    return new ApiProblem(500, "Internal error", detail, { instance });
  }
}

export function isProblemBody(value: unknown): value is ProblemBody {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.title === "string" && typeof candidate.status === "number";
}
