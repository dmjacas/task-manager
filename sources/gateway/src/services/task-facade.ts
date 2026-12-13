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
    private readonly meMaxEntries = 1000,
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

  stats(user: UserIdentity) {
    return this.client.stats(user);
  }

  /** Bonus: /me is cached for a short TTL because it is called on every render. */
  me(user: UserIdentity): UserIdentity {
    const cached = this.meCache.get(user.id);
    if (cached && cached.expiresAt > this.now()) {
      return cached.user;
    }
    this.meCache.delete(user.id); // re-insert so Map order = age
    if (this.meCache.size >= this.meMaxEntries) this.evict();
    this.meCache.set(user.id, { user, expiresAt: this.now() + this.meTtlMs });
    return user;
  }

  /** Bounded cache: drop expired entries, then the oldest if still full. */
  private evict(): void {
    const now = this.now();
    for (const [id, entry] of this.meCache) {
      if (entry.expiresAt <= now) this.meCache.delete(id);
    }
    while (this.meCache.size >= this.meMaxEntries) {
      const oldest = this.meCache.keys().next().value;
      if (oldest === undefined) break;
      this.meCache.delete(oldest);
    }
  }

  /** Visible for tests. */
  get meCacheSize(): number {
    return this.meCache.size;
  }
}

export type { Task, TaskApi };
