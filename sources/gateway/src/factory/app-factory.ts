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
import { registerGraphQL } from "../graphql/plugin.js";
import { registerTaskRoutes } from "../routes/tasks.js";
import { requestContext } from "../request-context.js";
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
 * TRUST_PROXY is a hop count; Fastify 5 fails closed on a bare number, so it
 * becomes a proxy-addr function that trusts only the nearest `hops` peers.
 * With 1 hop (Cloud Run) request.ip is the address appended by Google's front
 * end, and client-supplied X-Forwarded-For entries to its left are ignored.
 */
function toTrustProxy(value: boolean | number): boolean | ((address: string, hop: number) => boolean) {
  if (typeof value !== "number") return value;
  return (_address, hop) => hop < value;
}

/**
 * PATTERN: Factory + DI — one composition root builds the app with real or
 * fake dependencies (tests inject a verifier and a TaskService).
 */
export async function buildApp(deps: AppDependencies = {}): Promise<FastifyInstance> {
  const config = deps.config ?? loadConfig();
  if (config.authMode === "dev" && config.nodeEnv === "production") {
    // Defense in depth: loadConfig already refuses this combination.
    throw new Error("AUTH_MODE=dev is not allowed with NODE_ENV=production");
  }
  const app = Fastify({
    // Real client IP behind Cloud Run's front end (only the configured hops are trusted).
    trustProxy: toTrustProxy(config.trustProxy),
    logger: deps.logger ?? {
      level: config.logLevel,
      ...(config.nodeEnv === "development" ? { transport: { target: "pino-pretty" } } : {}),
    },
    requestIdHeader: "x-request-id",
    genReqId: (request) => (request.headers["x-request-id"] as string | undefined) ?? randomUUID(),
  });

  // Everything after onRequest runs inside this context (read by GoTaskClient).
  app.addHook("onRequest", (request, _reply, done) => {
    requestContext.run({ requestId: request.id }, done);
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

  // Not global: the limiter runs inside the protected scope after auth (below).
  // /health and /healthz stay unlimited for probes.
  await app.register(rateLimit, {
    global: false,
    max: config.rateLimitMax,
    timeWindow: config.rateLimitWindow,
    keyGenerator: (request) => (request.user ? `user:${request.user.id}` : `ip:${request.ip}`),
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

  // Cloud Run's front end reserves paths ending in "z": a public GET /healthz on
  // *.run.app answers Google's own 404 and never reaches the container. /health
  // is the public probe; /healthz is kept for local runs and container probes.
  const health = async () => ({ status: "ok" });
  app.get("/health", health);
  app.get("/healthz", health);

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
  const authHook = createAuthHook(verifier, config.authMode);
  const limit = app.rateLimit();
  await app.register(async (scope) => {
    // Auth first, then the limiter keyed by uid (or by real client IP when the
    // token was rejected). A 429 overrides the 401 once the IP is over quota.
    scope.addHook("preHandler", async (request, reply) => {
      try {
        await authHook(request, reply);
      } finally {
        await limit.call(scope, request, reply);
      }
    });
    await registerTaskRoutes(scope, handlers);
    // Bonus N8: GraphQL shares the facade, auth hook and rate limiter.
    await registerGraphQL(scope, service, validator);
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
