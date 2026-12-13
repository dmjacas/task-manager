import { fileURLToPath } from "node:url";
import { buildApp } from "./factory/app-factory.js";
import { loadConfig } from "./config.js";

// Load .env when present (Node >=22). Missing file is not an error.
try {
  process.loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)));
} catch {
  // no .env: rely on real environment variables
}

const config = loadConfig();
const app = await buildApp({ config });

const shutdown = async (signal: string): Promise<void> => {
  app.log.info({ signal }, "shutting down");
  try {
    await app.close();
    process.exit(0);
  } catch (error) {
    app.log.error({ err: error }, "shutdown failed");
    process.exit(1);
  }
};

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

try {
  await app.listen({ host: "0.0.0.0", port: config.port });
  app.log.info({ port: config.port, authMode: config.authMode }, "gateway listening");
} catch (error) {
  app.log.error({ err: error }, "cannot start gateway");
  process.exit(1);
}
