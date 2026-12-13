"use client";

import {
  faCalendarDays,
  faCheck,
  faCircleNotch,
  faClock,
  faTrashCan,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { dates } from "@/lib/format/date-strategy";
import type { Task } from "@/lib/types/task";

interface TaskItemProps {
  task: Task;
  busy?: boolean;
  index?: number;
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
}

/**
 * PATTERN: Presentational — receives data and callbacks only. The container
 * page owns fetching and mutations.
 */
export function TaskItem({ task, busy = false, index = 0, onComplete, onDelete }: TaskItemProps) {
  const completed = task.status === "completed";

  return (
    <article
      aria-busy={busy}
      data-testid="task-item"
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
      className={`group relative animate-fade-up overflow-hidden rounded-2xl border bg-white p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-soft sm:p-5 ${
        completed ? "border-emerald-100 bg-emerald-50/30" : "border-ink-100"
      }`}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onComplete(task.id)}
          disabled={completed || busy}
          aria-label={
            completed ? `Tarea completada: ${task.title}` : `Completar tarea: ${task.title}`
          }
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
            completed
              ? "border-emerald-500 bg-emerald-500 text-white"
              : "border-ink-300 text-transparent hover:border-brand-500 hover:bg-brand-50 hover:text-brand-500"
          }`}
        >
          <FontAwesomeIcon icon={faCheck} className="h-3 w-3" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`min-w-0 break-words text-sm font-semibold leading-6 transition sm:text-[15px] ${
                completed
                  ? "text-ink-400 line-through decoration-emerald-500/70 decoration-2"
                  : "text-ink-900"
              }`}
            >
              {task.title}
            </h3>
            <span
              className={`chip ${
                completed
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              {completed ? "Completada" : "Pendiente"}
            </span>
          </div>

          {task.description ? (
            <p
              className={`mt-1 whitespace-pre-line break-words text-sm leading-6 ${
                completed ? "text-ink-400" : "text-ink-500"
              }`}
            >
              {task.description}
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-ink-400">
            <span className="inline-flex items-center gap-1.5">
              <FontAwesomeIcon icon={faCalendarDays} className="h-3 w-3" />
              {dates.formatDate(task.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FontAwesomeIcon icon={faClock} className="h-3 w-3" />
              {dates.formatTime(task.createdAt)}
            </span>
            {task.completedAt ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-600">
                <FontAwesomeIcon icon={faCheck} className="h-3 w-3" />
                {dates.formatDate(task.completedAt)} · {dates.formatTime(task.completedAt)}
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDelete(task.id)}
          disabled={busy}
          aria-label={`Eliminar tarea: ${task.title}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-300 opacity-100 transition hover:bg-rose-50 hover:text-rose-500 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <FontAwesomeIcon icon={faTrashCan} className="h-3.5 w-3.5" />
        </button>
      </div>

      {busy ? (
        <div className="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-[1px]">
          <FontAwesomeIcon
            icon={faCircleNotch}
            spin
            className="h-5 w-5 text-brand-500"
            aria-label="Actualizando tarea"
          />
        </div>
      ) : null}
    </article>
  );
}
