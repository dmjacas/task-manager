import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { OasValidator } from "../src/validation/oas-validator.js";

const oasPath = fileURLToPath(new URL("../../../oas/openapi.yaml", import.meta.url));

describe("OAS validator", () => {
  it("applies defaults and coerces the query", async () => {
    const validator = await OasValidator.load(oasPath);
    const result = validator.validateQuery<{ limit: number; cursor?: string }>("listTasks", {});
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.limit).toBe(10);

    const coerced = validator.validateQuery<{ limit: number }>("listTasks", { limit: "25" });
    expect(coerced.ok).toBe(true);
    if (coerced.ok) expect(coerced.value.limit).toBe(25);
  });

  it("rejects an out-of-range limit", async () => {
    const validator = await OasValidator.load(oasPath);
    const result = validator.validateQuery("listTasks", { limit: "0" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]?.field).toBe("limit");
  });

  it("rejects unknown body fields and missing titles", async () => {
    const validator = await OasValidator.load(oasPath);
    const unknown = validator.validateBody("createTask", { title: "x", extra: 1 });
    expect(unknown.ok).toBe(false);

    const missing = validator.validateBody("createTask", {});
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.errors.some((e) => e.field === "title")).toBe(true);
  });

  it("defaults description to an empty string", async () => {
    const validator = await OasValidator.load(oasPath);
    const result = validator.validateBody<{ title: string; description: string }>("createTask", {
      title: "ok",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.description).toBe("");
  });

  it("validates ULID path parameters", async () => {
    const validator = await OasValidator.load(oasPath);
    expect(validator.validateParams("getTask", { id: "01J8ZZZZZZZZZZZZZZZZZZZZZZ" }).ok).toBe(true);
    expect(validator.validateParams("getTask", { id: "abc" }).ok).toBe(false);
  });
});
