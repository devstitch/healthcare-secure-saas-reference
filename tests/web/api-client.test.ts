import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __setQueryClientForTests,
  ApiError,
  apiRequest,
  createAppQueryClient,
  endpointFns,
  getMe,
  getQueryClient,
  setOnUnauthenticated,
  resetOnUnauthenticated,
} from "@/client/api";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("H3 API client", () => {
  beforeEach(() => {
    __setQueryClientForTests(createAppQueryClient());
    resetOnUnauthenticated();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
    resetOnUnauthenticated();
  });

  it("H3-T1 client sends credentials: 'include' on every request", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(200, { status: "ok" }));
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/api/health", { fetchImpl: fetchMock as unknown as typeof fetch });

    expect(fetchMock).toHaveBeenCalled();
    const firstCall = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(firstCall[1].credentials).toBe("include");
  });

  it("H3-T2 error contract parsed into ApiError with code and requestId", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(404, {
        error: { code: "NOT_FOUND", message: "Resource not found", requestId: "req-abc" },
      }),
    );

    await expect(
      apiRequest("/api/cases/x", { fetchImpl: fetchMock as unknown as typeof fetch }),
    ).rejects.toMatchObject({
      name: "ApiError",
      code: "NOT_FOUND",
      requestId: "req-abc",
      status: 404,
    });
  });

  it("H3-T3 VALIDATION_FAILED fields mapped by path", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(400, {
        error: {
          code: "VALIDATION_FAILED",
          message: "Validation failed",
          requestId: "req-val",
          fields: [{ path: "phone", issue: "invalid_format" }],
        },
      }),
    );

    try {
      await apiRequest("/api/cases", {
        method: "POST",
        json: {},
        fetchImpl: fetchMock as unknown as typeof fetch,
      });
      expect.fail("expected throw");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.code).toBe("VALIDATION_FAILED");
      expect(apiErr.fields).toEqual([{ path: "phone", issue: "invalid_format" }]);
    }
  });

  it("H3-T4 non-JSON 500 → generic INTERNAL error, no raw text shown", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("SECRET_STACK_TRACE leaked", {
          status: 500,
          headers: { "Content-Type": "text/plain" },
        }),
    );

    try {
      await apiRequest("/api/boom", { fetchImpl: fetchMock as unknown as typeof fetch });
      expect.fail("expected throw");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.code).toBe("INTERNAL");
      expect(apiErr.message).toBe("Something went wrong");
      expect(apiErr.message).not.toMatch(/SECRET_STACK_TRACE/);
    }
  });

});

describe("H3-T5 401 handling (isolated)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
    resetOnUnauthenticated();
  });

  it("H3-T5 any 401 → cache cleared + redirect called", async () => {
    __setQueryClientForTests(createAppQueryClient());
    const redirect = vi.fn();
    setOnUnauthenticated(redirect);

    getQueryClient().setQueryData(["me"], { id: "u1" });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(401, {
          error: {
            code: "UNAUTHENTICATED",
            message: "Not authenticated",
            requestId: "req-401",
          },
        }),
      ),
    );

    await expect(getMe()).rejects.toBeInstanceOf(ApiError);
    expect(getQueryClient().getQueryData(["me"])).toBeUndefined();
    expect(redirect).toHaveBeenCalledTimes(1);
  });
});

describe("H3-T7 no storage writes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("H3-T7 no endpoint function writes to localStorage/sessionStorage", async () => {
    const lsSet = vi.spyOn(Storage.prototype, "setItem");
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/download-url")) {
        return jsonResponse(200, { url: "https://example.test/x", expiresInSeconds: 60 });
      }
      if (url.includes("/api/admin/users")) {
        return jsonResponse(200, { items: [] });
      }
      if (url.includes("/api/admin/audit")) {
        return jsonResponse(200, { items: [], page: 1, size: 20, total: 0 });
      }
      if (url.includes("/api/me")) {
        return jsonResponse(200, {
          id: "11111111-1111-4111-8111-111111111111",
          email: "a@example.test",
          displayName: "Patient A",
          role: "PATIENT",
        });
      }
      if (url.includes("/logout")) {
        return new Response(null, { status: 204 });
      }
      return jsonResponse(200, { ok: true, status: "ok", id: "x" });
    });
    vi.stubGlobal("fetch", fetchMock);

    const docId = "9b2e0000-0000-4000-8000-000000000009";
    const userId = "22222222-2222-4222-8222-222222222222";

    await endpointFns.register({ email: "a@example.test", password: "password12345" });
    await endpointFns.login({ email: "a@example.test", password: "password12345" });
    await endpointFns.getMe();
    await endpointFns.getDocumentDownloadUrl(docId);
    await endpointFns.listUsers();
    await endpointFns.updateUser(userId, { isActive: false });
    await endpointFns.listAudit({ page: 1, size: 20 });
    await endpointFns.getHealth();
    await endpointFns.logout();

    expect(lsSet.mock.calls).toHaveLength(0);
  });
});
