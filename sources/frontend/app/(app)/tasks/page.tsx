"use client";

import {
  faArrowRotateRight,
  faCircleCheck,
  faCircleExclamation,
  faCircleNotch,
  faLayerGroup,
  faListCheck,
  faShieldHalved,
  faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { InfiniteSentinel } from "@/components/InfiniteSentinel";
import { TaskForm } from "@/components/TaskForm";
import { TaskList } from "@/components/TaskList";
import { ApiError, createTaskApiClient } from "@/lib/api/task-api-client";
import { useAuth } from "@/lib/auth/auth-context";
import { dates } from "@/lib/format/date-strategy";
import { taskStore, useTaskStore } from "@/lib/store/task-store";
import type { CreateTaskInput, Task, TaskPage } from "@/lib/types/task";

const TASKS_KEY = ["tasks"] as const;
// Own root key: TASKS_KEY is a prefix filter, so ["tasks", ...] would receive the page updaters.
const STATS_KEY = ["task-stats"] as const;
type Pages = InfiniteData<TaskPage, string | null>;

function updateTaskInCache(client: QueryClient, id: string, update: (task: Task) => Task) {
  client.setQueriesData<Pages>({ queryKey: TASKS_KEY }, (old) => {
    if (!old) return old;
    return {
      ...old,
      pages: old.pages.map((page) => ({
        ...page,
        items: page.items.map((task) => (task.id === id ? update(task) : task)),
      })),
    };
  });
}

function removeTaskFromCache(client: QueryClient, id: string) {
  client.setQueriesData<Pages>({ queryKey: TASKS_KEY }, (old) => {
    if (!old) return old;
    return {
      ...old,
      pages: old.pages.map((page) => ({
        ...page,
        items: page.items.filter((task) => task.id !== id),
      })),
    };
  });
}

function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    const field = error.fieldErrors[0];
    return field ? `${field.field}: ${field.message}` : error.message;
  }
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

function firstName(name: string): string {
  return name.split(/\s+/)[0] ?? name;
}

export default function TasksPage() {
  const { user, getToken } = useAuth();
  const queryClient = useQueryClient();
  const { busy } = useTaskStore();
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    setToday(new Date());
  }, []);

  const api = useMemo(() => createTaskApiClient(getToken), [getToken]);

  const query = useInfiniteQuery({
    queryKey: TASKS_KEY,
    queryFn: ({ pageParam }) => api.list(10, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? (lastPage.nextCursor ?? undefined) : undefined,
  });

  const tasks = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data],
  );

  // Totals come from the backend: the list only holds the pages scrolled so far.
  const statsQuery = useQuery({ queryKey: STATS_KEY, queryFn: () => api.stats() });
  const stats = statsQuery.data;
  const total = stats?.total ?? 0;
  const completed = stats?.completed ?? 0;
  const pending = stats?.pending ?? 0;
  const progress = total === 0 ? 0 : Math.round((completed / total) * 100);
  const counter = (value: number) => (stats ? value : "—");
  const refreshStats = () => void queryClient.invalidateQueries({ queryKey: STATS_KEY });

  const createMutation = useMutation({
    mutationFn: (input: CreateTaskInput) => api.create(input),
    onSuccess: (task) => {
      queryClient.setQueriesData<Pages>({ queryKey: TASKS_KEY }, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page, index) =>
            index === 0
              ? {
                  ...page,
                  items: [task, ...page.items.filter((item) => item.id !== task.id)],
                }
              : page,
          ),
        };
      });
      taskStore.notify("success", `“${task.title}” agregada.`);
      void queryClient.invalidateQueries({ queryKey: TASKS_KEY });
    },
    onError: (error) => taskStore.notify("error", describeError(error)),
    onSettled: refreshStats,
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => api.complete(id),
    onMutate: async (id) => {
      taskStore.markBusy(id, true);
      await queryClient.cancelQueries({ queryKey: TASKS_KEY });
      updateTaskInCache(queryClient, id, (task) => ({
        ...task,
        status: "completed",
        completedAt: new Date(),
      }));
    },
    onSuccess: (task) => {
      updateTaskInCache(queryClient, task.id, () => task);
      taskStore.notify("success", `“${task.title}” completada.`);
    },
    onError: (error) => {
      taskStore.notify("error", describeError(error));
      void queryClient.invalidateQueries({ queryKey: TASKS_KEY });
    },
    onSettled: (_data, _error, id) => {
      taskStore.markBusy(id, false);
      refreshStats();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.remove(id),
    onMutate: async (id) => {
      taskStore.markBusy(id, true);
      await queryClient.cancelQueries({ queryKey: TASKS_KEY });
      removeTaskFromCache(queryClient, id);
    },
    onSuccess: (_data, id) => {
      taskStore.notify("info", "Tarea eliminada.");
      queryClient.setQueriesData<Pages>({ queryKey: TASKS_KEY }, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: page.items.filter((task) => task.id !== id),
          })),
        };
      });
    },
    onError: (error) => {
      taskStore.notify("error", describeError(error));
      void queryClient.invalidateQueries({ queryKey: TASKS_KEY });
    },
    onSettled: (_data, _error, id) => {
      taskStore.markBusy(id, false);
      refreshStats();
    },
  });

  const handleCreate = async (input: CreateTaskInput) => {
    await createMutation.mutateAsync(input);
  };

  return (
    <div className="space-y-6">
      <section className="animate-fade-up">
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip bg-white text-ink-500 shadow-sm">
            <FontAwesomeIcon icon={faWandMagicSparkles} className="h-3 w-3 text-brand-500" />
            {today ? dates.formatLongDate(today) : "Hoy"}
          </span>
          <span className="chip bg-emerald-50 text-emerald-600">
            <FontAwesomeIcon icon={faShieldHalved} className="h-3 w-3" />
            Sesión verificada
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-black tracking-tight text-ink-900 sm:text-4xl">
          Hola, <span className="text-gradient">{user ? firstName(user.displayName) : "de nuevo"}</span>.
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-ink-500">
          Captura lo que tienes en mente, cierra lo que ya terminaste y mantén el foco en el
          siguiente paso.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="card flex items-center gap-3 px-4 py-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
              <FontAwesomeIcon icon={faListCheck} className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xl font-black leading-none text-ink-900">{counter(pending)}</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-ink-400">
                Pendientes
              </p>
            </div>
          </div>
          <div className="card flex items-center gap-3 px-4 py-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-500">
              <FontAwesomeIcon icon={faCircleCheck} className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xl font-black leading-none text-ink-900">{counter(completed)}</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-ink-400">
                Completadas
              </p>
            </div>
          </div>
          <div className="card flex items-center gap-3 px-4 py-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-500">
              <FontAwesomeIcon icon={faLayerGroup} className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xl font-black leading-none text-ink-900">{counter(total)}</p>
                <p className="text-[11px] font-semibold text-ink-400">{progress}%</p>
              </div>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-ink-400">
                Total
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand-500 to-emerald-400 transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <TaskForm onSubmit={handleCreate} />

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-ink-400">
              Tus tareas
            </h2>
            <p className="text-xs text-ink-400">
              {query.hasNextPage
                ? "Desplázate para cargar más desde el servidor."
                : "Todas las tareas cargadas."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void query.refetch();
              void statsQuery.refetch();
            }}
            aria-label="Actualizar tareas"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-ink-400 shadow-sm transition hover:text-brand-600"
          >
            <FontAwesomeIcon
              icon={query.isFetching && !query.isFetchingNextPage ? faCircleNotch : faArrowRotateRight}
              spin={query.isFetching && !query.isFetchingNextPage}
              className="h-3.5 w-3.5"
            />
          </button>
        </div>

        {query.isError ? (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">
            <FontAwesomeIcon icon={faCircleExclamation} className="mt-0.5 h-4 w-4" />
            <div className="flex-1 text-sm">
              <p className="font-semibold">No pudimos cargar tus tareas.</p>
              <p className="text-xs text-rose-600">{describeError(query.error)}</p>
            </div>
            <button type="button" onClick={() => void query.refetch()} className="btn-ghost text-xs">
              Reintentar
            </button>
          </div>
        ) : null}

        <TaskList
          tasks={tasks}
          busy={busy}
          loading={query.isLoading}
          onComplete={(id) => completeMutation.mutate(id)}
          onDelete={(id) => deleteMutation.mutate(id)}
        />

        <InfiniteSentinel
          hasNextPage={Boolean(query.hasNextPage)}
          isFetchingNextPage={query.isFetchingNextPage}
          hasItems={tasks.length > 0}
          onLoadMore={() => void query.fetchNextPage()}
        />
      </section>

      <footer className="border-t border-ink-100 pt-5 text-center text-[11px] font-medium text-ink-300">
        Task Manager · Next.js + Go + Firestore · Hecho con IA
      </footer>
    </div>
  );
}
