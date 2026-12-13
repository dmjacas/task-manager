import { AsyncLocalStorage } from "node:async_hooks";

/** Per-request context so the Go client can forward the gateway's X-Request-Id. */
export const requestContext = new AsyncLocalStorage<{ requestId: string }>();
