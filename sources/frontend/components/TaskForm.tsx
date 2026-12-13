"use client";

import { faCircleNotch, faPlus, faPenToSquare } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useState, type FormEvent } from "react";
import type { CreateTaskInput } from "@/lib/types/task";

interface TaskFormProps {
  onSubmit: (input: CreateTaskInput) => Promise<void>;
}

const TITLE_MAX = 120;
const DESCRIPTION_MAX = 1000;

export function TaskForm({ onSubmit }: TaskFormProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("El título es obligatorio.");
      return;
    }
    if (cleanTitle.length > TITLE_MAX) {
      setError(`El título admite hasta ${TITLE_MAX} caracteres.`);
      return;
    }
    if (description.length > DESCRIPTION_MAX) {
      setError(`La descripción admite hasta ${DESCRIPTION_MAX} caracteres.`);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({ title: cleanTitle, description: description.trim() });
      setTitle("");
      setDescription("");
    } catch (caught) {
      setError((caught as Error).message || "No se pudo crear la tarea.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="card relative overflow-hidden p-5 sm:p-6"
      aria-label="Crear tarea"
    >
      <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-brand-100/60 blur-2xl" />

      <div className="relative flex items-center gap-2 text-sm font-bold text-ink-800">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <FontAwesomeIcon icon={faPenToSquare} className="h-3.5 w-3.5" />
        </span>
        Nueva tarea
      </div>

      <div className="relative mt-4 space-y-3">
        <div>
          <label htmlFor="task-title" className="sr-only">
            Título de la tarea
          </label>
          <input
            id="task-title"
            name="title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (error) setError(null);
            }}
            maxLength={TITLE_MAX}
            placeholder="¿Qué necesitas hacer?"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "task-form-error" : undefined}
            className="field text-base font-medium"
          />
          <div className="mt-1 flex justify-end text-[11px] font-medium text-ink-300">
            {title.length}/{TITLE_MAX}
          </div>
        </div>

        <div>
          <label htmlFor="task-description" className="sr-only">
            Descripción de la tarea
          </label>
          <textarea
            id="task-description"
            name="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={DESCRIPTION_MAX}
            rows={2}
            placeholder="Detalles opcionales (contexto, enlaces, criterios…)"
            className="field resize-none"
          />
          <div className="mt-1 flex justify-end text-[11px] font-medium text-ink-300">
            {description.length}/{DESCRIPTION_MAX}
          </div>
        </div>

        {error ? (
          <p
            id="task-form-error"
            role="alert"
            className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-600"
          >
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-3">
          <p className="hidden text-[11px] font-medium text-ink-300 sm:block">
            El identificador lo asigna el sistema.
          </p>
          <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto">
            {submitting ? (
              <FontAwesomeIcon icon={faCircleNotch} spin className="h-4 w-4" />
            ) : (
              <FontAwesomeIcon icon={faPlus} className="h-4 w-4" />
            )}
            {submitting ? "Creando…" : "Agregar tarea"}
          </button>
        </div>
      </div>
    </form>
  );
}
