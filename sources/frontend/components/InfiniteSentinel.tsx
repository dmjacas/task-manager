"use client";

import { faCircleNotch, faFlagCheckered } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useRef } from "react";

interface InfiniteSentinelProps {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  hasItems: boolean;
  onLoadMore: () => void;
}

/**
 * PATTERN: Strategy (browser capability) — native IntersectionObserver drives
 * infinite scroll; a manual button remains as accessible fallback.
 */
export function InfiniteSentinel({
  hasNextPage,
  isFetchingNextPage,
  hasItems,
  onLoadMore,
}: InfiniteSentinelProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef(onLoadMore);

  useEffect(() => {
    loadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    const element = ref.current;
    if (!element || !hasNextPage || isFetchingNextPage) return;
    if (typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMoreRef.current();
        }
      },
      { rootMargin: "240px 0px", threshold: 0.01 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage]);

  if (!hasItems) return null;

  return (
    <div ref={ref} data-testid="infinite-sentinel" className="flex flex-col items-center gap-3 py-6">
      {isFetchingNextPage ? (
        <>
          <FontAwesomeIcon icon={faCircleNotch} spin className="h-5 w-5 text-brand-500" />
          <p className="text-xs font-medium text-ink-400">Cargando más tareas…</p>
        </>
      ) : hasNextPage ? (
        <>
          <div className="h-1.5 w-1.5 rounded-full bg-brand-300" />
          <button type="button" onClick={onLoadMore} className="btn-ghost text-xs">
            Cargar más
          </button>
        </>
      ) : (
        <span className="chip bg-white text-ink-400 shadow-sm">
          <FontAwesomeIcon icon={faFlagCheckered} className="h-3 w-3" />
          Has llegado al final
        </span>
      )}
    </div>
  );
}
