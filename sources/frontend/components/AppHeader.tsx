"use client";

import { faArrowRightFromBracket, faListCheck } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth/auth-context";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AppHeader() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [avatarFailed, setAvatarFailed] = useState(false);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/60 bg-white/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-accent-500 text-white shadow-lg shadow-brand-600/25">
            <FontAwesomeIcon icon={faListCheck} className="h-4.5 w-4.5" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-tight text-ink-900">Task Manager</p>
            <p className="hidden text-[11px] font-medium text-ink-400 sm:block">
              Enfócate en lo que importa
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <div className="hidden text-right sm:block">
            <p className="max-w-[180px] truncate text-sm font-semibold text-ink-800">
              {user.displayName}
            </p>
            <p className="max-w-[180px] truncate text-xs text-ink-400">{user.email}</p>
          </div>

          {user.photoURL && !avatarFailed ? (
            <img
              src={user.photoURL}
              alt={`Foto de ${user.displayName}`}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-10 w-10 rounded-full border-2 border-white shadow-md"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 shadow-inner">
              {initials(user.displayName)}
            </div>
          )}

          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-400 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <FontAwesomeIcon icon={faArrowRightFromBracket} className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
