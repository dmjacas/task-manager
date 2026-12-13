import { describe, expect, it } from "vitest";
import { ContractError, toTask, toTaskPage } from "@/lib/api/task-adapter";

const dto = {
  id: "01J8ZZZZZZZZZZZZZZZZZZZZZZ",
  title: "Comprar pan",
  description: "Integral",
  status: "pending",
  createdAt: "2026-12-13T14:05:00.000Z",
  completedAt: null,
};

describe("task adapter", () => {
  it("converts ISO strings to Date objects", () => {
    const task = toTask(dto);
    expect(task.createdAt).toBeInstanceOf(Date);
    expect(task.createdAt.toISOString()).toBe("2026-12-13T14:05:00.000Z");
    expect(task.completedAt).toBeNull();
    expect(task.status).toBe("pending");
  });

  it("converts completedAt when present", () => {
    const task = toTask({ ...dto, status: "completed", completedAt: "2026-12-13T15:00:00.000Z" });
    expect(task.completedAt).toBeInstanceOf(Date);
  });

  it("maps pages preserving the cursor contract", () => {
    const page = toTaskPage({ items: [dto], nextCursor: "abc", hasMore: true });
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe("abc");
    expect(page.hasMore).toBe(true);
  });

  it("rejects unknown statuses", () => {
    expect(() => toTask({ ...dto, status: "archived" })).toThrow(ContractError);
  });

  it("rejects malformed dates", () => {
    expect(() => toTask({ ...dto, createdAt: "not-a-date" })).toThrow(ContractError);
  });

  it("rejects lists without items", () => {
    expect(() => toTaskPage({ items: undefined, nextCursor: null, hasMore: false } as never)).toThrow(
      ContractError,
    );
  });
});
