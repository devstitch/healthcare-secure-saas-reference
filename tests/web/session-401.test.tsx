import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __setQueryClientForTests,
  apiRequest,
  createAppQueryClient,
  getQueryClient,
} from "@/client/api";
import { SessionProvider } from "@/components/providers/SessionProvider";

const replace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace,
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("H5 mid-session 401", () => {
  beforeEach(() => {
    replace.mockReset();
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H5-T5 /me returns 401 mid-session (deactivated user) → logout flow (AC-21 UI side)", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      if (url.includes("/api/me")) {
        return jsonResponse(200, {
          id: "u1",
          email: "a@example.test",
          role: "CUSTOMER",
        });
      }
      return jsonResponse(404, { error: { code: "NOT_FOUND", message: "x", requestId: "r" } });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <SessionProvider>
        <div>app</div>
      </SessionProvider>,
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    getQueryClient().setQueryData(["cases"], [{ id: "c1" }]);

    fetchMock.mockImplementation(async () =>
      jsonResponse(401, {
        error: { code: "UNAUTHENTICATED", message: "deactivated", requestId: "d" },
      }),
    );

    await expect(apiRequest("/api/cases")).rejects.toMatchObject({ status: 401 });

    await waitFor(() => {
      expect(getQueryClient().getQueryCache().getAll()).toHaveLength(0);
      expect(replace).toHaveBeenCalled();
      const dest = String(replace.mock.calls.find((c) => String(c[0]).startsWith("/login"))?.[0] ?? "");
      expect(dest.startsWith("/login?expired=1")).toBe(true);
    });
  });
});
