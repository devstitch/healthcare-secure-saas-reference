import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RequireRole } from "@/components/auth/RequireRole";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { __setQueryClientForTests, createAppQueryClient } from "@/client/api";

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

describe("H5 session route guards", () => {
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

  it("H5-T1 unauthenticated user visiting /cases → /login", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(401, {
          error: { code: "UNAUTHENTICATED", message: "nope", requestId: "r" },
        }),
      ),
    );

    render(
      <SessionProvider>
        <RequireRole allowed={["CUSTOMER"]}>
          <h1>My cases</h1>
        </RequireRole>
      </SessionProvider>,
    );

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/login");
    });
    expect(screen.queryByRole("heading", { name: "My cases" })).not.toBeInTheDocument();
  });

  it("H5-T2 CUSTOMER visiting /admin → redirected to /cases (no admin UI rendered first)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(200, {
          id: "u1",
          email: "customer@example.test",
          role: "CUSTOMER",
        }),
      ),
    );

    render(
      <SessionProvider>
        <RequireRole allowed={["ADMIN"]}>
          <h1>Admin</h1>
        </RequireRole>
      </SessionProvider>,
    );

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/cases");
    });
    expect(screen.queryByRole("heading", { name: "Admin" })).not.toBeInTheDocument();
  });
});
