"use client";

import {
  faArrowRight,
  faBolt,
  faCheck,
  faCircleExclamation,
  faCloud,
  faCompass,
  faListCheck,
  faLock,
} from "@fortawesome/free-solid-svg-icons";
import { faGoogle } from "@fortawesome/free-brands-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/auth-context";

const features = [
  { icon: faLock, title: "Google SSO", text: "Tu sesión, protegida por Firebase Auth." },
  { icon: faCloud, title: "Siempre contigo", text: "Tareas sincronizadas en Firestore." },
  { icon: faBolt, title: "Scroll infinito", text: "Paginación real desde el back-end." },
];

export default function LoginPage() {
  const { user, loading, configured, error, signInWithGoogle } = useAuth();
  const router = useRouter();
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/tasks");
  }, [loading, user, router]);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-ink-950 text-white">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-30" />
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-96 w-96 rounded-full bg-accent-500/20 blur-3xl" />

      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
        <section className="hidden lg:block">
          <div className="inline-flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg shadow-brand-500/30">
              <FontAwesomeIcon icon={faListCheck} className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight">Task Manager</span>
          </div>

          <h1 className="mt-10 max-w-xl text-5xl font-black leading-[1.05] tracking-tight">
            Menos ruido,
            <br />
            <span className="bg-gradient-to-r from-brand-300 via-white to-accent-300 bg-clip-text text-transparent">
              más cosas hechas.
            </span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-ink-300">
            Un espacio sereno para capturar, ordenar y cerrar tus tareas. Entra con tu cuenta
            de Google y retoma justo donde lo dejaste.
          </p>

          <div className="mt-10 grid max-w-xl gap-3">
            {features.map((feature, index) => (
              <div
                key={feature.title}
                style={{ animationDelay: `${index * 90 + 150}ms` }}
                className="flex animate-fade-up items-center gap-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-brand-200">
                  <FontAwesomeIcon icon={feature.icon} className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{feature.title}</p>
                  <p className="text-xs text-ink-300">{feature.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 flex items-center gap-3 text-xs font-medium text-ink-400">
            <FontAwesomeIcon icon={faCompass} className="h-3.5 w-3.5" />
            Next.js · Go · Firestore · IA
          </div>
        </section>

        <section className="animate-fade-up">
          <div className="mx-auto w-full max-w-md rounded-[2rem] border border-white/10 bg-white/[0.07] p-8 shadow-2xl backdrop-blur-2xl sm:p-10">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg shadow-brand-500/40 lg:hidden">
              <FontAwesomeIcon icon={faListCheck} className="h-6 w-6" />
            </div>

            <p className="mt-6 text-xs font-bold uppercase tracking-[0.22em] text-brand-200">
              Bienvenido
            </p>
            <h2 className="mt-3 text-3xl font-black tracking-tight">Inicia sesión</h2>
            <p className="mt-2 text-sm leading-6 text-ink-300">
              Usa tu cuenta de Google. No creamos contraseñas ni guardamos credenciales.
            </p>

            {!configured ? (
              <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-amber-100">
                <FontAwesomeIcon icon={faCircleExclamation} className="mt-0.5 h-4 w-4" />
                <p className="text-xs leading-5">
                  Firebase no está configurado. Copia{" "}
                  <code className="rounded bg-black/30 px-1">.env.example</code> a{" "}
                  <code className="rounded bg-black/30 px-1">.env.local</code> y completa las
                  variables.
                </p>
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="mt-6 rounded-2xl bg-rose-500/15 px-4 py-3 text-sm text-rose-100">
                {error}
              </p>
            ) : null}

            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn || loading || !configured}
              className="mt-8 flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-5 py-3.5 text-sm font-bold text-ink-900 shadow-xl transition hover:-translate-y-0.5 hover:shadow-2xl disabled:cursor-not-allowed disabled:opacity-50"
            >
              {signingIn ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-300 border-t-ink-900" />
              ) : (
                <FontAwesomeIcon icon={faGoogle} className="h-4 w-4 text-[#4285F4]" />
              )}
              {signingIn ? "Conectando…" : "Continuar con Google"}
              <FontAwesomeIcon icon={faArrowRight} className="ml-auto h-3.5 w-3.5 text-ink-300" />
            </button>

            <div className="mt-8 space-y-3 border-t border-white/10 pt-6">
              {[
                "Acceso privado: sin sesión no hay tareas.",
                "Tus tareas solo las ves tú.",
                "Cierra sesión cuando quieras.",
              ].map((item) => (
                <p key={item} className="flex items-center gap-2 text-xs text-ink-300">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-300">
                    <FontAwesomeIcon icon={faCheck} className="h-2 w-2" />
                  </span>
                  {item}
                </p>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] text-ink-400">
            Al continuar aceptas el uso de tu nombre y correo para mostrar tu perfil.
          </p>
        </section>
      </div>
    </main>
  );
}
