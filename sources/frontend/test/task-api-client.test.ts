import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ApiError, TaskApiClient } from "@/lib/api/task-api-client";

const BASE = "http://api.test";
const TASK_DTO = {
  id: "01J8ZZZZZZZZZZZZZZZZZZZZZZ",
  title: "Escribir tests",
  description: "",
  status: "pending",
  createdAt: "2026-12-13T14:05:00.000Z",
  completedAt: null,
};

const server = setupServer();

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("TaskApiClient", () => {
  it("lists tasks with the cursor and adapts the response", async () => {
    server.use(
      http.get(`${BASE}/api/v1/tasks`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get("limit")).toBe("10");
        expect(url.searchParams.get("cursor")).toBe("abc");
        expect(request.headers.get("authorization")).toBe("Bearer token-1");
        return HttpResponse.json({ items: [TASK_DTO], nextCursor: null, hasMore: false });
      }),
    );
    const client = new TaskApiClient(BASE, async () => "token-1");
    const page = await client.list(10, "abc");
    expect(page.items[0]?.title).toBe("Escribir tests");
    expect(page.items[0]?.createdAt).toBeInstanceOf(Date);
    expect(page.hasMore).toBe(false);
  });

  it("reads the task totals from /tasks/stats", async () => {
    server.use(
      http.get(`${BASE}/api/v1/tasks/stats`, ({ request }) => {
        expect(request.headers.get("authorization")).toBe("Bearer token-1");
        return HttpResponse.json({ total: 25, pending: 20, completed: 5 });
      }),
    );
    const client = new TaskApiClient(BASE, async () => "token-1");
    await expect(client.stats()).resolves.toEqual({ total: 25, pending: 20, completed: 5 });
  });

  it("refreshes the token once after a 401 and retries", async () => {
    let calls = 0;
    server.use(
      http.get(`${BASE}/api/v1/tasks`, ({ request }) => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json(
            { type: "about:blank", title: "Unauthorized", status: 401 },
            { status: 401, headers: { "content-type": "application/problem+json" } },
          );
        }
        expect(request.headers.get("authorization")).toBe("Bearer fresh-token");
        return HttpResponse.json({ items: [], nextCursor: null, hasMore: false });
      }),
    );
    const getToken = vi.fn(async (force = false) => (force ? "fresh-token" : "stale-token"));
    const client = new TaskApiClient(BASE, getToken);
    const page = await client.list();
    expect(page.items).toEqual([]);
    expect(calls).toBe(2);
    expect(getToken).toHaveBeenCalledWith(true);
  });

  it("maps problem+json errors to ApiError with field errors", async () => {
    server.use(
      http.post(`${BASE}/api/v1/tasks`, () =>
        HttpResponse.json(
          {
            type: "https://task-manager.dev/problems/validation-error",
            title: "Validation error",
            status: 422,
            detail: "The request payload is invalid",
            errors: [{ field: "title", message: "is required" }],
          },
          { status: 422, headers: { "content-type": "application/problem+json" } },
        ),
      ),
    );
    const client = new TaskApiClient(BASE, async () => "token");
    await expect(client.create({ title: "", description: "" })).rejects.toSatisfy((error: unknown) => {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(422);
      expect(apiError.fieldErrors[0]?.field).toBe("title");
      return true;
    });
  });

  it("handles 204 on delete", async () => {
    server.use(
      http.delete(`${BASE}/api/v1/tasks/:id`, () => new HttpResponse(null, { status: 204 })),
    );
    const client = new TaskApiClient(BASE, async () => "token");
    await expect(client.remove("01J8ZZZZZZZZZZZZZZZZZZZZZZ")).resolves.toBeUndefined();
  });

  it("returns a friendly error when there is no session", async () => {
    const client = new TaskApiClient(BASE, async () => null);
    await expect(client.list()).rejects.toMatchObject({ status: 401 });
  });

  it("completes a task and adapts timestamps", async () => {
    server.use(
      http.post(`${BASE}/api/v1/tasks/:id/complete`, () =>
        HttpResponse.json({
          ...TASK_DTO,
          status: "completed",
          completedAt: "2026-12-13T15:00:00.000Z",
        }),
      ),
    );
    const client = new TaskApiClient(BASE, async () => "token");
    const task = await client.complete(TASK_DTO.id);
    expect(task.status).toBe("completed");
    expect(task.completedAt?.toISOString()).toBe("2026-12-13T15:00:00.000Z");
  });
});
