import type { CreateTaskInput, ListQuery, PatchTaskInput, Task, TaskApi, TaskService, UserIdentity } from "../types.js";

interface CacheEntry {
  user: UserIdentity;
  expiresAt: number;
}

/**
 * PATTERN: Facade — one application-facing API hides identity forwarding,
 * ownership and /me caching from the HTTP routes.
 */
export class TaskFacade implements TaskService {
  private readonly meCache = new Map<string, CacheEntry>();

  constructor(
    private readonly client: TaskApi,
    private readonly meTtlMs = 60_000,
    private readonly now: () => number = () => Date.now(),
  ) {}

  list(user: UserIdentity, query: ListQuery) {
    return this.client.list(user, query);
  }

  create(user: UserIdentity, input: CreateTaskInput) {
    return this.client.create(user, input);
  }

  get(user: UserIdentity, id: string) {
    return this.client.get(user, id);
  }

  patch(user: UserIdentity, id: string, input: PatchTaskInput) {
    return this.client.patch(user, id, input);
  }

  complete(user: UserIdentity, id: string) {
    return this.client.complete(user, id);
  }

  remove(user: UserIdentity, id: string) {
    return this.client.remove(user, id);
  }

  /** Bonus: /me is cached for a short TTL because it is called on every render. */
  me(user: UserIdentity): UserIdentity {
    const cached = this.meCache.get(user.id);
    if (cached && cached.expiresAt > this.now()) {
      return cached.user;
    }
    this.meCache.set(user.id, { user, expiresAt: this.now() + this.meTtlMs });
    return user;
  }
}

export type { Task, TaskApi };
