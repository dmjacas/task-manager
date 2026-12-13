"use client";

import {
  faCircleCheck,
  faCircleExclamation,
  faCircleInfo,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { taskStore, useTaskStore } from "@/lib/store/task-store";

const styles = {
  success: {
    icon: faCircleCheck,
    wrapper: "border-emerald-200 bg-emerald-50 text-emerald-900",
    iconClass: "text-emerald-500",
  },
  error: {
    icon: faCircleExclamation,
    wrapper: "border-rose-200 bg-rose-50 text-rose-900",
    iconClass: "text-rose-500",
  },
  info: {
    icon: faCircleInfo,
    wrapper: "border-brand-200 bg-brand-50 text-brand-900",
    iconClass: "text-brand-500",
  },
} as const;

export function ToastViewport() {
  const { notice } = useTaskStore();
  if (!notice) return null;
  const style = styles[notice.kind];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm animate-pop-in"
    >
      <div
        className={`flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-soft ${style.wrapper}`}
      >
        <FontAwesomeIcon icon={style.icon} className={`mt-0.5 h-5 w-5 ${style.iconClass}`} />
        <p className="flex-1 text-sm font-medium leading-5">{notice.message}</p>
        <button
          type="button"
          onClick={() => taskStore.dismiss()}
          aria-label="Cerrar notificación"
          className="rounded-lg p-1 text-current/60 transition hover:bg-black/5 hover:text-current"
        >
          <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
