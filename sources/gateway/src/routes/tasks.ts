import type { FastifyInstance } from "fastify";
import type { TaskHandlers } from "../factory/handler-factory.js";

/** Registers the protected gateway routes behind the auth hook. */
export async function registerTaskRoutes(app: FastifyInstance, handlers: TaskHandlers): Promise<void> {
  app.get("/api/v1/me", handlers.me);
  app.get("/api/v1/tasks", handlers.list);
  app.post("/api/v1/tasks", handlers.create);
  // Static segment: Fastify resolves it before the parametric /tasks/:id.
  app.get("/api/v1/tasks/stats", handlers.stats);
  app.get("/api/v1/tasks/:id", handlers.get);
  app.patch("/api/v1/tasks/:id", handlers.patch);
  app.post("/api/v1/tasks/:id/complete", handlers.complete);
  app.delete("/api/v1/tasks/:id", handlers.remove);
}
