import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import { DevTokenVerifier, FirebaseTokenVerifier } from "../auth/token-verifier.js";
import { createAuthHook } from "../auth/auth-hook.js";
import { GoTaskClient } from "../clients/go-task-client.js";
import { loadConfig, type GatewayConfig } from "../config.js";
import { ApiProblem } from "../errors/problem.js";
import { createTaskHandlers } from "../factory/handler-factory.js";
import { registerTaskRoutes } from "../routes/tasks.js";
import { TaskFacade } from "../services/task-facade.js";
import type { TaskService, TokenVerifier } from "../types.js";
import { OasValidator } from "../validation/oas-validator.js";

export interface AppDependencies {
  config?: GatewayConfig;
  verifier?: TokenVerifier;
  taskService?: TaskService;
  validator?: OasValidator;
  logger?: boolean | Record<string, unknown>;
}

/**
 * PATTERN: Factory + DI — one composition root builds the app with real or
 * fake dependencies (tests inject a verifier and a TaskService).
 */
export async function buildApp(deps: AppDependencies = {}): Promise<FastifyInstance> {
  const config = deps.config ?? loadConfig();
  const app = Fastify({
    logger: deps.logger ?? {
      level: config.logLevel,
      ...(config.nodeEnv === "development" ? { transport: { target: "pino-pretty" } } : {}),
    },
    requestIdHeader: "x-request-id",
    genReqId: (request) => (request.headers["x-request-id"] as string | undefined) ?? randomUUID(),
  });

  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      callback(null, config.frontendOrigins.includes(origin));
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id", "Location"],
    maxAge: 3600,
  });

  await app.register(rateLimit, {
    max: config.rateLimitMax,
    timeWindow: config.rateLimitWindow,
    keyGenerator: (request) => request.user?.id ?? request.ip,
    errorResponseBuilder: (_request, context) => {
      const error = new Error(`Rate limit exceeded: max ${context.max} requests per ${context.after}`);
      (error as Error & { statusCode?: number }).statusCode = context.statusCode;
      return error;
    },
  });

  const validator = deps.validator ?? (await OasValidator.load(config.oasPath));
  const verifier =
    deps.verifier ??
    (config.authMode === "dev"
      ? new DevTokenVerifier(config.devUser)
      : new FirebaseTokenVerifier(config.firebaseProjectId));
  const service = deps.taskService ?? new TaskFacade(new GoTaskClient(config));

  app.get("/healthz", async () => ({ status: "ok" }));

  app.setNotFoundHandler((request, reply) => {
    const problem = ApiProblem.notFound(`Route ${request.method} ${request.url} not found`, request.url);
    reply.code(problem.status).type("application/problem+json; charset=utf-8").send(problem.toJSON());
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    const problem =
      error instanceof ApiProblem
        ? error
        : error.statusCode === 429
          ? ApiProblem.rateLimited(request.url)
          : error.statusCode && error.statusCode >= 400 && error.statusCode < 500
            ? new ApiProblem(
                error.statusCode,
                "Bad request",
                error.message,
                { instance: request.url },
              )
            : ApiProblem.internal();
    if (problem.status >= 500) {
      request.log.error({ err: error }, "unhandled request error");
    }
    reply
      .code(problem.status)
      .type("application/problem+json; charset=utf-8")
      .send(problem.toJSON(request.url));
  });


  const handlers = createTaskHandlers(service, validator);
  await app.register(async (scope) => {
    scope.addHook("preHandler", createAuthHook(verifier, config.authMode));
    await registerTaskRoutes(scope, handlers);
  });

  app.addHook("onSend", async (request, reply, payload) => {
    reply.header("X-Request-Id", request.id);
    if (reply.statusCode === 429) {
      reply.type("application/problem+json; charset=utf-8");
    }
    return payload;
  });


  return app;
}
