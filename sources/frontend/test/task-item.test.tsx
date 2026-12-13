import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TaskItem } from "@/components/TaskItem";
import type { Task } from "@/lib/types/task";

const baseTask: Task = {
  id: "01J8ZZZZZZZZZZZZZZZZZZZZZZ",
  title: "Preparar la demo",
  description: "Grabar el video de BMad",
  status: "pending",
  createdAt: new Date("2026-12-13T19:05:00.000Z"),
  completedAt: null,
};

describe("TaskItem", () => {
  it("renders title, description, date and time", () => {
    render(<TaskItem task={baseTask} onComplete={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText("Preparar la demo")).toBeInTheDocument();
    expect(screen.getByText("Grabar el video de BMad")).toBeInTheDocument();
    expect(screen.getByText(/13-dic-26/)).toBeInTheDocument();
    expect(screen.getByText(/^\d{2}:\d{2}$/)).toBeInTheDocument();
    expect(screen.getByText("Pendiente")).toBeInTheDocument();
  });

  it("strikes through completed tasks", () => {
    const completed: Task = {
      ...baseTask,
      status: "completed",
      completedAt: new Date("2026-12-13T20:00:00.000Z"),
    };
    render(<TaskItem task={completed} onComplete={vi.fn()} onDelete={vi.fn()} />);
    const title = screen.getByRole("heading", { name: "Preparar la demo" });
    expect(title.className).toContain("line-through");
    expect(screen.getByText("Completada")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tarea completada/ })).toBeDisabled();
  });

  it("fires complete and delete callbacks", async () => {
    const onComplete = vi.fn();
    const onDelete = vi.fn();
    const user = userEvent.setup();
    render(<TaskItem task={baseTask} onComplete={onComplete} onDelete={onDelete} />);
    await user.click(screen.getByRole("button", { name: /Completar tarea/ }));
    expect(onComplete).toHaveBeenCalledWith(baseTask.id);
    await user.click(screen.getByRole("button", { name: /Eliminar tarea/ }));
    expect(onDelete).toHaveBeenCalledWith(baseTask.id);
  });

  it("shows a busy overlay and blocks actions", () => {
    render(<TaskItem task={baseTask} busy onComplete={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByRole("article")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: /Completar tarea/ })).toBeDisabled();
  });
});
