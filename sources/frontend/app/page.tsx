"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { faListCheck } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/tasks");
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-4 text-ink-500">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/30 animate-float">
          <FontAwesomeIcon icon={faListCheck} className="h-6 w-6" />
        </div>
        <p className="text-sm font-medium">Cargando Task Manager…</p>
      </div>
    </main>
  );
}
