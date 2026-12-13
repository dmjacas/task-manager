import type { IResolvers } from "mercurius";
import { ApiProblem } from "../errors/problem.js";
import type { ListQuery, TaskService, UserIdentity } from "../types.js";
import type { OasValidator, ValidationResult } from "../validation/oas-validator.js";

export interface GraphQLContext {
  user: UserIdentity;
}

function unwrap<T>(result: ValidationResult<T>): T {
  if (!result.ok) {
    throw ApiProblem.validation(result.errors, "/graphql");
  }
  return result.value;
}

/**
 * PATTERN: Facade — GraphQL is only a second transport. Resolvers delegate to
 * the same TaskFacade as REST, so pagination, cursor encoding and identity
 * forwarding stay in one place. Request rules still come from the OAS strategy
 * (`listTasks`, `getTask`), so both transports cannot drift apart.
 */
export function createResolvers(service: TaskService, validator: OasValidator) {
  const query = {
    me: (_root: unknown, _args: unknown, context: GraphQLContext): UserIdentity =>
      service.me(context.user),

    tasks: (
      _root: unknown,
      args: { limit?: number; cursor?: string },
      context: GraphQLContext,
    ) => {
      const query = unwrap(validator.validateQuery<ListQuery>("listTasks", args));
      return service.list(context.user, {
        limit: query.limit ?? 10,
        cursor: query.cursor,
      });
    },

    task: (_root: unknown, args: { id: string }, context: GraphQLContext) => {
      const params = unwrap(validator.validateParams<{ id: string }>("getTask", args));
      return service.get(context.user, params.id);
    },
  };

  return { Query: query } as IResolvers<unknown, GraphQLContext>;
}
