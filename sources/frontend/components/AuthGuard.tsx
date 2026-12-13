"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { faListCheck } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useAuth } from "@/lib/auth/auth-context";

/**
 * Static export has no Next middleware, so the session guard lives in the
 * (app) layout. The gateway also enforces 401: defence in depth (ADR-002).
 */
export function AuthGuard({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-ink-400">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-3xl bg-white shadow-card">
            <FontAwesomeIcon icon={faListCheck} className="h-6 w-6 text-brand-500" />
            <span className="absolute inset-0 animate-ping rounded-3xl border border-brand-200" />
          </div>
          <p className="text-sm font-medium">Verificando tu sesión…</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm font-medium text-ink-400">Redirigiendo al inicio de sesión…</p>
      </main>
    );
  }

  return <>{children}</>;
}
