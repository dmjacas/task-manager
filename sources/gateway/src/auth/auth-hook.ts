import type { FastifyReply, FastifyRequest } from "fastify";
import { ApiProblem } from "../errors/problem.js";
import type { TokenVerifier } from "../types.js";

/**
 * PATTERN: Chain of Responsibility — authentication is a link that can be
 * composed in front of any protected route.
 */
export function createAuthHook(verifier: TokenVerifier, mode: "firebase" | "dev") {
  return async function authHook(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    const header = request.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      throw ApiProblem.unauthorized("Missing Bearer token", request.url);
    }
    const token = header.slice("Bearer ".length).trim();
    if (!token) {
      throw ApiProblem.unauthorized("Empty Bearer token", request.url);
    }
    try {
      request.user = await verifier.verify(token);
    } catch (error) {
      request.log.info({ err: error, mode }, "token verification failed");
      throw ApiProblem.unauthorized("Invalid or expired Firebase ID token", request.url);
    }
  };
}

export function requireUser(request: FastifyRequest): NonNullable<FastifyRequest["user"]> {
  if (!request.user) {
    throw ApiProblem.unauthorized(undefined, request.url);
  }
  return request.user;
}
