import { describe, expect, it, vi } from "vitest";
import { taskStore } from "@/lib/store/task-store";

describe("taskStore", () => {
  it("notifies subscribers when a task becomes busy", () => {
    const listener = vi.fn();
    const unsubscribe = taskStore.subscribe(listener);
    taskStore.markBusy("task-1", true);
    expect(listener).toHaveBeenCalled();
    expect(taskStore.getSnapshot().busy["task-1"]).toBe(true);
    taskStore.markBusy("task-1", false);
    expect(taskStore.getSnapshot().busy["task-1"]).toBeUndefined();
    unsubscribe();
  });

  it("publishes and dismisses notices", () => {
    const listener = vi.fn();
    const unsubscribe = taskStore.subscribe(listener);
    taskStore.notify("success", "Tarea creada");
    expect(taskStore.getSnapshot().notice).toMatchObject({
      kind: "success",
      message: "Tarea creada",
    });
    taskStore.dismiss();
    expect(taskStore.getSnapshot().notice).toBeNull();
    unsubscribe();
  });
});
