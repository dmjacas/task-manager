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
  devUser: { id: string; email: string; name: string; picture: string };
  requestTimeoutMs: number;
}

function intFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): GatewayConfig {
  const nodeEnv = env.NODE_ENV ?? "development";
  const goServiceUrl = (env.GO_SERVICE_URL ?? "http://localhost:8080").replace(/\/+$/, "");
  const defaultAudience = nodeEnv === "production" ? goServiceUrl : "";
  const defaultOas = fileURLToPath(new URL("../../../oas/openapi.yaml", import.meta.url));

  return {
    nodeEnv,
    port: intFromEnv("PORT", 8081),
    logLevel: env.LOG_LEVEL ?? "info",
    firebaseProjectId: env.FIREBASE_PROJECT_ID ?? "dotted-wind-332118",
    goServiceUrl,
    goServiceAudience: env.GO_SERVICE_AUDIENCE ?? defaultAudience,
    frontendOrigins: (env.FRONTEND_ORIGINS ?? "http://localhost:3000")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    rateLimitMax: intFromEnv("RATE_LIMIT_MAX", 120),
    rateLimitWindow: env.RATE_LIMIT_WINDOW ?? "1 minute",
    oasPath: env.OAS_PATH ?? defaultOas,
    authMode: env.AUTH_MODE === "dev" ? "dev" : "firebase",
    devUser: {
      id: env.DEV_USER_ID ?? "local-dev",
      email: env.DEV_USER_EMAIL ?? "local-dev@example.com",
      name: env.DEV_USER_NAME ?? "Local Dev",
      picture: env.DEV_USER_PICTURE ?? "",
    },
    requestTimeoutMs: intFromEnv("REQUEST_TIMEOUT_MS", 10_000),
  };
}
