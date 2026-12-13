import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";
import { buildApp } from "../src/factory/app-factory.js";

describe("loadConfig", () => {
  it("refuses AUTH_MODE=dev in production", () => {
    expect(() => loadConfig({ NODE_ENV: "production", AUTH_MODE: "dev" })).toThrow(/AUTH_MODE=dev/);
  });

  it("refuses an unknown AUTH_MODE in production instead of falling back", () => {
    expect(() => loadConfig({ NODE_ENV: "production", AUTH_MODE: "Dev" })).toThrow(/Unknown AUTH_MODE/);
  });

  it("defaults to firebase when AUTH_MODE is absent or not 'dev'", () => {
    expect(loadConfig({ NODE_ENV: "production" }).authMode).toBe("firebase");
    expect(loadConfig({ NODE_ENV: "production", AUTH_MODE: "firebase" }).authMode).toBe("firebase");
    expect(loadConfig({ NODE_ENV: "development", AUTH_MODE: "Dev" }).authMode).toBe("firebase");
  });

  it("keeps AUTH_MODE=dev for development and test", () => {
    expect(loadConfig({ NODE_ENV: "development", AUTH_MODE: "dev" }).authMode).toBe("dev");
    expect(loadConfig({ NODE_ENV: "test", AUTH_MODE: "dev" }).authMode).toBe("dev");
    expect(loadConfig({ AUTH_MODE: "dev" }).authMode).toBe("dev");
  });

  it("reads TRUST_PROXY as a hop count (1 by default in production)", () => {
    expect(loadConfig({ NODE_ENV: "production" }).trustProxy).toBe(1);
    expect(loadConfig({ NODE_ENV: "development" }).trustProxy).toBe(false);
    expect(loadConfig({ NODE_ENV: "production", TRUST_PROXY: "2" }).trustProxy).toBe(2);
    expect(loadConfig({ NODE_ENV: "production", TRUST_PROXY: "false" }).trustProxy).toBe(false);
    expect(() => loadConfig({ TRUST_PROXY: "abc" })).toThrow(/TRUST_PROXY/);
  });

  it("reads rate limit settings from the given env (120 / 1 minute by default)", () => {
    const defaults = loadConfig({});
    expect([defaults.rateLimitMax, defaults.rateLimitWindow]).toEqual([120, "1 minute"]);
    const custom = loadConfig({ RATE_LIMIT_MAX: "7", RATE_LIMIT_WINDOW: "10 seconds" });
    expect([custom.rateLimitMax, custom.rateLimitWindow]).toEqual([7, "10 seconds"]);
  });

  it("buildApp never instantiates the dev verifier in production", async () => {
    const config = { ...loadConfig({ NODE_ENV: "test" }), nodeEnv: "production", authMode: "dev" as const };
    await expect(buildApp({ config, logger: false })).rejects.toThrow(/AUTH_MODE=dev/);
  });
});
