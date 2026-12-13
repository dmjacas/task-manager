export interface UserIdentity {
  id: string;
  email: string;
  name: string;
  picture: string;
}

export type TaskStatus = "pending" | "completed";

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  createdAt: string;
  completedAt: string | null;
}

export interface TaskList {
  items: Task[];
  nextCursor: string | null;
  hasMore: boolean;
}

/** Counters over every task of the caller (total = pending + completed). */
export interface TaskStats {
  total: number;
  pending: number;
  completed: number;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
}

export interface PatchTaskInput {
  title?: string;
  description?: string;
}

export interface ListQuery {
  limit: number;
  cursor?: string;
}

export interface FieldError {
  field: string;
  message: string;
}

export interface TokenVerifier {
  verify(token: string): Promise<UserIdentity>;
}

/**
 * Port used by the facade. PATTERN: Adapter — the HTTP client implements this
 * port so the routes never depend on the Go transport.
 */
export interface TaskApi {
  list(user: UserIdentity, query: ListQuery): Promise<TaskList>;
  create(user: UserIdentity, input: CreateTaskInput): Promise<Task>;
  get(user: UserIdentity, id: string): Promise<Task>;
  patch(user: UserIdentity, id: string, input: PatchTaskInput): Promise<Task>;
  complete(user: UserIdentity, id: string): Promise<Task>;
  remove(user: UserIdentity, id: string): Promise<void>;
  stats(user: UserIdentity): Promise<TaskStats>;
}

export interface TaskService {
  list(user: UserIdentity, query: ListQuery): Promise<TaskList>;
  create(user: UserIdentity, input: CreateTaskInput): Promise<Task>;
  get(user: UserIdentity, id: string): Promise<Task>;
  patch(user: UserIdentity, id: string, input: PatchTaskInput): Promise<Task>;
  complete(user: UserIdentity, id: string): Promise<Task>;
  remove(user: UserIdentity, id: string): Promise<void>;
  stats(user: UserIdentity): Promise<TaskStats>;
  me(user: UserIdentity): UserIdentity;
}

declare module "fastify" {
  interface FastifyRequest {
    user?: UserIdentity;
  }
}
