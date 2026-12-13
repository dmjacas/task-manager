import type { FastifyInstance } from "fastify";
import { GraphQLError } from "graphql";
import mercurius, { type IResolvers, type MercuriusOptions } from "mercurius";
import { requireUser } from "../auth/auth-hook.js";
import { ApiProblem } from "../errors/problem.js";
import type { TaskService } from "../types.js";
import type { OasValidator } from "../validation/oas-validator.js";
import { createResolvers } from "./resolvers.js";
import { schema } from "./schema.js";

type ErrorFormatter = NonNullable<MercuriusOptions["errorFormatter"]>;

/**
 * Resolver failures keep the GraphQL envelope (HTTP 200 with `errors`) but
 * carry the RFC 9457 problem fields in `extensions`, so callers see the same
 * status/type/field errors as the REST API.
 */
const formatGraphQLError: ErrorFormatter = (execution) => {
  const errors = execution.errors.map((error) => {
    const problem = error.originalError instanceof ApiProblem ? error.originalError : undefined;
    return new GraphQLError(error.message, {
      nodes: error.nodes,
      source: error.source,
      positions: error.positions,
      path: error.path,
      originalError: error.originalError,
      extensions: problem
        ? {
            code: problem.type,
            status: problem.status,
            title: problem.title,
            ...(problem.detail ? { detail: problem.detail } : {}),
            ...(problem.errors ? { errors: problem.errors } : {}),
          }
        : { code: "https://task-manager.dev/problems/internal-error", status: 500 },
    });
  });
  return { statusCode: 200, response: { data: execution.data ?? null, errors } };
};

/**
 * Registers POST /graphql inside the already-protected scope, so it inherits
 * the Firebase auth hook and the per-uid rate limit of the REST routes.
 * GraphiQL is intentionally off: it would need an unauthenticated page.
 */
export async function registerGraphQL(
  app: FastifyInstance,
  service: TaskService,
  validator: OasValidator,
): Promise<void> {
  const options: MercuriusOptions = {
    schema,
    // Mercurius merges this custom context with its own (app, reply, ...).
    // The cast keeps resolvers typed with our `{ user }` context.
    resolvers: createResolvers(service, validator) as unknown as IResolvers,
    context: (request) => ({ user: requireUser(request) }),
    graphiql: false,
    queryDepth: 8,
    errorFormatter: formatGraphQLError,
  };
  await app.register(mercurius, options);
}
