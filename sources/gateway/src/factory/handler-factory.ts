import type { FastifyReply, FastifyRequest } from "fastify";
import { ApiProblem } from "../errors/problem.js";
import { requireUser } from "../auth/auth-hook.js";
import type { CreateTaskInput, ListQuery, PatchTaskInput, TaskService } from "../types.js";
import type { OasValidator, ValidationResult } from "../validation/oas-validator.js";

function unwrap<T>(result: ValidationResult<T>, request: FastifyRequest): T {
  if (!result.ok) {
    throw ApiProblem.validation(result.errors, request.url);
  }
  return result.value;
}

/**
 * PATTERN: Factory — handlers are built from their dependencies (facade +
 * validator) instead of importing singletons, which keeps tests trivial.
 */
export function createTaskHandlers(service: TaskService, validator: OasValidator) {
  function id(request: FastifyRequest): string {
    return unwrap(validator.validateParams<{ id: string }>("getTask", request.params), request).id;
  }

  return {
    me: async (request: FastifyRequest) => {
      return service.me(requireUser(request));
    },

    list: async (request: FastifyRequest) => {
      const query = unwrap(validator.validateQuery<ListQuery>("listTasks", request.query), request);
      return service.list(requireUser(request), { limit: query.limit ?? 10, cursor: query.cursor });
    },

    stats: async (request: FastifyRequest) => {
      return service.stats(requireUser(request));
    },

    create: async (request: FastifyRequest, reply: FastifyReply) => {
      const body = unwrap(
        validator.validateBody<CreateTaskInput>("createTask", request.body),
        request,
      );
      const task = await service.create(requireUser(request), body);
      reply.header("Location", `/api/v1/tasks/${task.id}`);
      reply.code(201);
      return task;
    },

    get: async (request: FastifyRequest) => {
      return service.get(requireUser(request), id(request));
    },

    patch: async (request: FastifyRequest) => {
      const body = unwrap(
        validator.validateBody<PatchTaskInput>("updateTask", request.body),
        request,
      );
      return service.patch(requireUser(request), id(request), body);
    },

    complete: async (request: FastifyRequest) => {
      return service.complete(requireUser(request), id(request));
    },

    remove: async (request: FastifyRequest, reply: FastifyReply) => {
      await service.remove(requireUser(request), id(request));
      reply.code(204);
      return null;
    },
  };
}

export type TaskHandlers = ReturnType<typeof createTaskHandlers>;
