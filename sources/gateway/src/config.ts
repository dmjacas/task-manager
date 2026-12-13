import { fileURLToPath } from "node:url";

export type AuthMode = "firebase" | "dev";

export interface GatewayConfig {
  nodeEnv: string;
  port: number;
  logLevel: string;
  firebaseProjectId: string;
  goServiceUrl: string;
  goServiceAudience: string;
  frontendOrigins: string[];
  rateLimitMax: number;
  rateLimitWindow: string;
  oasPath: string;
  authMode: AuthMode;
  /** Fastify trustProxy: number of trusted hops (Cloud Run = 1) or false. */
  trustProxy: boolean | number;
  devUser: { id: string; email: string; name: string; picture: string };
  requestTimeoutMs: number;
}

function intFromEnv(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * AUTH_MODE accepts only "firebase" (default) or "dev". "dev" is refused in
 * production, and so is any unknown value, so a typo never opens the API.
 */
export function resolveAuthMode(raw: string | undefined, nodeEnv: string): AuthMode {
  const value = raw?.trim() ?? "";
  if (nodeEnv === "production") {
    if (value === "dev") throw new Error("AUTH_MODE=dev is not allowed with NODE_ENV=production");
    if (value !== "" && value !== "firebase") {
      throw new Error(`Unknown AUTH_MODE "${value}" with NODE_ENV=production (expected "firebase")`);
    }
  }
  return value === "dev" ? "dev" : "firebase";
}

function trustProxyFromEnv(raw: string | undefined, nodeEnv: string): boolean | number {
  const value = raw?.trim().toLowerCase();
  if (!value) return nodeEnv === "production" ? 1 : false;
  if (value === "false") return false;
  if (value === "true") return true;
  const hops = Number.parseInt(value, 10);
  if (!Number.isInteger(hops) || hops < 0) throw new Error(`Invalid TRUST_PROXY "${raw}" (expected a hop count)`);
  return hops;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): GatewayConfig {
  const nodeEnv = env.NODE_ENV ?? "development";
  const goServiceUrl = (env.GO_SERVICE_URL ?? "http://localhost:8080").replace(/\/+$/, "");
  const defaultAudience = nodeEnv === "production" ? goServiceUrl : "";
  const defaultOas = fileURLToPath(new URL("../../../oas/openapi.yaml", import.meta.url));

  return {
    nodeEnv,
    port: intFromEnv(env, "PORT", 8081),
    logLevel: env.LOG_LEVEL ?? "info",
    firebaseProjectId: env.FIREBASE_PROJECT_ID ?? "dotted-wind-332118",
    goServiceUrl,
    goServiceAudience: env.GO_SERVICE_AUDIENCE ?? defaultAudience,
    frontendOrigins: (env.FRONTEND_ORIGINS ?? "http://localhost:3000")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    rateLimitMax: intFromEnv(env, "RATE_LIMIT_MAX", 120),
    rateLimitWindow: env.RATE_LIMIT_WINDOW ?? "1 minute",
    oasPath: env.OAS_PATH ?? defaultOas,
    authMode: resolveAuthMode(env.AUTH_MODE, nodeEnv),
    trustProxy: trustProxyFromEnv(env.TRUST_PROXY, nodeEnv),
    devUser: {
      id: env.DEV_USER_ID ?? "local-dev",
      email: env.DEV_USER_EMAIL ?? "local-dev@example.com",
      name: env.DEV_USER_NAME ?? "Local Dev",
      picture: env.DEV_USER_PICTURE ?? "",
    },
    requestTimeoutMs: intFromEnv(env, "REQUEST_TIMEOUT_MS", 10_000),
  };
}
