"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type Auth,
  type User,
} from "firebase/auth";
import { getFirebaseAuth, googleProvider, isFirebaseConfigured } from "@/lib/firebase";
import type { AppUser } from "@/lib/types/task";

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  configured: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  getToken: (forceRefresh?: boolean) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEV_TOKEN = process.env.NEXT_PUBLIC_DEV_TOKEN ?? "";
const DEV_USER: AppUser = {
  uid: "local-dev",
  displayName: "Local Dev",
  email: "local-dev@example.com",
  photoURL: null,
};

function mapUser(user: User): AppUser {
  return {
    uid: user.uid,
    displayName: user.displayName ?? user.email?.split("@")[0] ?? "Usuario",
    email: user.email ?? "",
    photoURL: user.photoURL,
  };
}

/**
 * PATTERN: Observer — the provider subscribes to Firebase Auth and publishes
 * the session to every consumer. Components never touch Firebase directly.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const configured = isFirebaseConfigured() || Boolean(DEV_TOKEN);

  useEffect(() => {
    if (DEV_TOKEN) {
      setUser(DEV_USER);
      setLoading(false);
      return;
    }
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (next) => {
      setUser(next ? mapUser(next) : null);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    if (DEV_TOKEN) {
      setUser(DEV_USER);
      return;
    }
    const auth = getFirebaseAuth();
    if (!auth) {
      setError("Firebase no está configurado. Revisa las variables NEXT_PUBLIC_FIREBASE_*.");
      return;
    }
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (caught) {
      const code = (caught as { code?: string }).code ?? "";
      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment" ||
        code === "auth/cancelled-popup-request"
      ) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      if (code === "auth/popup-closed-by-user") return;
      setError("No se pudo iniciar sesión con Google. Intenta de nuevo.");
    }
  }, []);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (auth) await firebaseSignOut(auth);
    setUser(null);
  }, []);

  const getToken = useCallback(
    async (forceRefresh = false): Promise<string | null> => {
      if (DEV_TOKEN) return DEV_TOKEN;
      const auth = getFirebaseAuth();
      if (!auth?.currentUser) return null;
      return auth.currentUser.getIdToken(forceRefresh);
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      configured,
      error,
      signInWithGoogle,
      signOut,
      getToken,
    }),
    [user, loading, configured, error, signInWithGoogle, signOut, getToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
