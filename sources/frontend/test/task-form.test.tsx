import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TaskForm } from "@/components/TaskForm";

describe("TaskForm", () => {
  it("requires a title", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<TaskForm onSubmit={onSubmit} />);
    await user.click(screen.getByRole("button", { name: /Agregar tarea/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/título es obligatorio/i);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("trims and submits the task", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<TaskForm onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText("Título de la tarea"), "  Comprar café  ");
    await user.type(screen.getByLabelText("Descripción de la tarea"), "  Grano colombiano ");
    await user.click(screen.getByRole("button", { name: /Agregar tarea/ }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        title: "Comprar café",
        description: "Grano colombiano",
      }),
    );
    expect(screen.getByLabelText("Título de la tarea")).toHaveValue("");
  });

  it("shows an error when the create call fails", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Servicio no disponible"));
    const user = userEvent.setup();
    render(<TaskForm onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText("Título de la tarea"), "Tarea");
    await user.click(screen.getByRole("button", { name: /Agregar tarea/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Servicio no disponible");
  });
});
