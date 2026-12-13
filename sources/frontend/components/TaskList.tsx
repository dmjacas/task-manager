"use client";

import { faInbox, faWandMagicSparkles } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { Task } from "@/lib/types/task";
import { TaskItem } from "./TaskItem";

interface TaskListProps {
  tasks: Task[];
  busy: Record<string, boolean>;
  loading: boolean;
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
}

function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
      <div className="flex items-start gap-4">
        <div className="h-6 w-6 rounded-full bg-ink-100" />
        <div className="flex-1 space-y-3">
          <div className="skeleton-line h-4 w-1/2" />
          <div className="skeleton-line h-3 w-4/5" />
          <div className="skeleton-line h-3 w-1/3" />
        </div>
      </div>
    </div>
  );
}

export function TaskList({ tasks, busy, loading, onComplete, onDelete }: TaskListProps) {
  if (loading) {
    return (
      <div className="space-y-3" aria-label="Cargando tareas">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-4 px-6 py-14 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-100 to-accent-100 text-brand-500">
          <FontAwesomeIcon icon={faInbox} className="h-7 w-7" />
        </div>
        <div>
          <h2 className="text-base font-bold text-ink-900">Todo despejado por aquí</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-ink-400">
            Crea tu primera tarea y empieza a avanzar. Consejo: las tareas pequeñas también
            cuentan.
          </p>
        </div>
        <span className="chip bg-brand-50 text-brand-600">
          <FontAwesomeIcon icon={faWandMagicSparkles} className="h-3 w-3" />
          Un paso a la vez
        </span>
      </div>
    );
  }

  return (
    <ul className="space-y-3" aria-label="Lista de tareas">
      {tasks.map((task, index) => (
        <li key={task.id}>
          <TaskItem
            task={task}
            index={index}
            busy={Boolean(busy[task.id])}
            onComplete={onComplete}
            onDelete={onDelete}
          />
        </li>
      ))}
    </ul>
  );
}
