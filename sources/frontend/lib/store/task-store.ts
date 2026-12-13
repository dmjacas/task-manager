"use client";

import { useSyncExternalStore } from "react";

export type NoticeKind = "success" | "error" | "info";

export interface Notice {
  id: number;
  kind: NoticeKind;
  message: string;
}

export interface TaskUiState {
  busy: Record<string, boolean>;
  notice: Notice | null;
}

const INITIAL: TaskUiState = { busy: {}, notice: null };

let state: TaskUiState = INITIAL;
let nextNoticeId = 1;
let dismissTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function emit(next: TaskUiState) {
  state = next;
  for (const listener of listeners) listener();
}

/**
 * PATTERN: Observer — a tiny external store observed through
 * useSyncExternalStore. UI chips (busy task ids) and toasts subscribe without
 * prop drilling.
 */
export const taskStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): TaskUiState {
    return state;
  },
  getServerSnapshot(): TaskUiState {
    return INITIAL;
  },
  markBusy(id: string, busy: boolean): void {
    const nextBusy = { ...state.busy };
    if (busy) nextBusy[id] = true;
    else delete nextBusy[id];
    emit({ ...state, busy: nextBusy });
  },
  notify(kind: NoticeKind, message: string): void {
    const notice: Notice = { id: nextNoticeId++, kind, message };
    emit({ ...state, notice });
    if (dismissTimer) clearTimeout(dismissTimer);
    dismissTimer = setTimeout(() => {
      emit({ ...state, notice: null });
    }, 4200);
  },
  dismiss(): void {
    if (dismissTimer) clearTimeout(dismissTimer);
    emit({ ...state, notice: null });
  },
};

export function useTaskStore(): TaskUiState {
  return useSyncExternalStore(
    taskStore.subscribe,
    taskStore.getSnapshot,
    taskStore.getServerSnapshot,
  );
}
