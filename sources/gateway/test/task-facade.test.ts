import { describe, expect, it } from "vitest";
import { TaskFacade } from "../src/services/task-facade.js";
import type { TaskApi, UserIdentity } from "../src/types.js";

const user = (id: string, name = id): UserIdentity => ({ id, name, email: `${id}@x.com`, picture: "" });

describe("TaskFacade /me cache", () => {
  it("expires entries after the TTL", () => {
    let now = 0;
    const facade = new TaskFacade({} as TaskApi, 1_000, () => now);
    expect(facade.me(user("a", "Old")).name).toBe("Old");
    expect(facade.me(user("a", "New")).name).toBe("Old"); // cached
    now = 1_001;
    expect(facade.me(user("a", "New")).name).toBe("New"); // expired -> refreshed
  });

  it("is bounded: evicts expired entries, then the oldest one", () => {
    let now = 0;
    const facade = new TaskFacade({} as TaskApi, 1_000, () => now, 3);
    facade.me(user("a"));
    now = 500;
    facade.me(user("b"));
    facade.me(user("c"));
    facade.me(user("d")); // full: nothing expired, evicts the oldest ("a")
    expect(facade.meCacheSize).toBe(3);
    expect(facade.me(user("a", "A2")).name).toBe("A2"); // "a" was evicted (and evicts "b")
    now = 1_600; // c, d, a expired
    facade.me(user("e"));
    expect(facade.meCacheSize).toBe(1);
  });

  it("defaults to at most 1000 entries", () => {
    const facade = new TaskFacade({} as TaskApi);
    for (let i = 0; i < 1_005; i++) facade.me(user(`u${i}`));
    expect(facade.meCacheSize).toBe(1_000);
  });
});
