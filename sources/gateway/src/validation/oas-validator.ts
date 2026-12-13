import { readFile } from "node:fs/promises";
import Ajv, { type ErrorObject, type ValidateFunction } from "ajv";
import addFormats from "ajv-formats";
import YAML from "yaml";
import type { FieldError } from "../types.js";

const SCHEMA_URN = "urn:task-manager:schemas:";

interface OperationSchemas {
  body?: ValidateFunction;
  query?: ValidateFunction;
  params?: ValidateFunction;
}

export type ValidationResult<T = unknown> =
  | { ok: true; value: T }
  | { ok: false; errors: FieldError[] };

type JsonObject = Record<string, unknown>;

function rewriteRefs(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(rewriteRefs);
  }
  if (value && typeof value === "object") {
    const out: JsonObject = {};
    for (const [key, child] of Object.entries(value as JsonObject)) {
      out[key] = rewriteRefs(child);
    }
    return out;
  }
  if (typeof value === "string" && value.startsWith("#/components/schemas/")) {
    return SCHEMA_URN + value.slice("#/components/schemas/".length);
  }
  return value;
}

function resolveRef(ref: string, document: JsonObject): JsonObject {
  const parts = ref.replace(/^#\//, "").split("/");
  let current: unknown = document;
  for (const part of parts) {
    if (!current || typeof current !== "object") {
      throw new Error(`Cannot resolve $ref ${ref}`);
    }
    current = (current as JsonObject)[part];
  }
  if (!current || typeof current !== "object") {
    throw new Error(`Cannot resolve $ref ${ref}`);
  }
  return current as JsonObject;
}

function parameterObject(parameter: JsonObject, document: JsonObject): JsonObject {
  return typeof parameter.$ref === "string" ? resolveRef(parameter.$ref, document) : parameter;
}

function buildParametersSchema(
  parameters: JsonObject[],
  location: "query" | "path",
  ajv: Ajv,
  operationId: string,
): ValidateFunction | undefined {
  const properties: JsonObject = {};
  const required: string[] = [];
  for (const parameter of parameters) {
    if (parameter.in !== location) continue;
    const name = parameter.name as string;
    const schema = rewriteRefs(parameter.schema ?? { type: "string" }) as JsonObject;
    properties[name] = schema;
    if (parameter.required === true) required.push(name);
  }
  if (Object.keys(properties).length === 0) return undefined;
  return ajv.compile({
    $id: `urn:task-manager:operation:${operationId}:${location}`,
    type: "object",
    properties,
    required,
    additionalProperties: false,
  });
}

function fieldFromError(error: ErrorObject): string {
  if (error.instancePath) return error.instancePath.replace(/^\//, "").replace(/\//g, ".");
  const params = error.params as Record<string, unknown>;
  if (typeof params.missingProperty === "string") return params.missingProperty;
  if (typeof params.additionalProperty === "string") return params.additionalProperty;
  return "body";
}

export function formatAjvErrors(errors: ErrorObject[] | null | undefined): FieldError[] {
  const seen = new Set<string>();
  const out: FieldError[] = [];
  for (const error of errors ?? []) {
    const field = fieldFromError(error);
    const key = field + "|" + error.message;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ field, message: error.message ?? "is invalid" });
  }
  return out;
}

/**
 * Loads request schemas from the same OpenAPI file served in `oas/`.
 * PATTERN: Strategy — the validator is an interchangeable request-validation
 * strategy; routes do not embed hand-written schemas.
 */
export class OasValidator {
  private constructor(
    private readonly operations: Map<string, OperationSchemas>,
  ) {}

  static async load(path: string): Promise<OasValidator> {
    const source = await readFile(path, "utf8");
    const document = YAML.parse(source) as JsonObject;
    const ajv = new Ajv({
      allErrors: true,
      coerceTypes: true,
      useDefaults: true,
      strict: false,
      removeAdditional: false,
      allowUnionTypes: true,
    });
    addFormats(ajv);

    const components = (document.components ?? {}) as JsonObject;
    const schemas = (components.schemas ?? {}) as Record<string, JsonObject>;
    for (const [name, schema] of Object.entries(schemas)) {
      ajv.addSchema({ ...(rewriteRefs(schema) as JsonObject), $id: SCHEMA_URN + name });
    }

    const operations = new Map<string, OperationSchemas>();
    const paths = (document.paths ?? {}) as Record<string, JsonObject>;
    for (const [, pathItem] of Object.entries(paths)) {
      const pathParameters = (pathItem.parameters as JsonObject[] | undefined) ?? [];
      for (const method of ["get", "post", "patch", "delete"] as const) {
        const operation = pathItem[method] as JsonObject | undefined;
        if (!operation) continue;
        const operationId = operation.operationId as string;
        if (!operationId) throw new Error(`Operation ${method} is missing operationId`);

        const parameters = [
          ...pathParameters,
          ...(((operation.parameters as JsonObject[] | undefined) ?? []) as JsonObject[]),
        ].map((parameter) => parameterObject(parameter, document));

        const entry: OperationSchemas = {
          query: buildParametersSchema(parameters, "query", ajv, operationId),
          params: buildParametersSchema(parameters, "path", ajv, operationId),
        };

        const requestBodyRaw = operation.requestBody as JsonObject | undefined;
        if (requestBodyRaw) {
          const requestBody =
            typeof requestBodyRaw.$ref === "string" ? resolveRef(requestBodyRaw.$ref, document) : requestBodyRaw;
          const content = (requestBody.content ?? {}) as JsonObject;
          const jsonContent = content["application/json"] as JsonObject | undefined;
          const bodySchema = jsonContent?.schema as JsonObject | undefined;
          if (bodySchema) {
            entry.body = ajv.compile({
              $id: `urn:task-manager:operation:${operationId}:body`,
              ...(rewriteRefs(bodySchema) as JsonObject),
            });
          }
        }
        operations.set(operationId, entry);
      }
    }

    return new OasValidator(operations);
  }

  private validate<T>(validateFn: ValidateFunction | undefined, value: unknown, operationId: string): ValidationResult<T> {
    if (!validateFn) return { ok: true, value: value as T };
    const clone = deepClone(value);
    if (validateFn(clone)) {
      return { ok: true, value: clone as T };
    }
    return { ok: false, errors: formatAjvErrors(validateFn.errors) };
  }

  validateBody<T = unknown>(operationId: string, value: unknown): ValidationResult<T> {
    return this.validate<T>(this.operations.get(operationId)?.body, value, operationId);
  }

  validateQuery<T = unknown>(operationId: string, value: unknown): ValidationResult<T> {
    return this.validate<T>(this.operations.get(operationId)?.query, value, operationId);
  }

  validateParams<T = unknown>(operationId: string, value: unknown): ValidationResult<T> {
    return this.validate<T>(this.operations.get(operationId)?.params, value, operationId);
  }
}

function deepClone<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}
