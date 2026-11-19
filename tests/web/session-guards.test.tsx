import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { publishSessionEstablished } from "@/client/session-sync";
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
      expect(replace).toHaveBeenCalled();
      const dest = String(replace.mock.calls[0]?.[0] ?? "");
      expect(dest.startsWith("/login")).toBe(true);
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

    // F-19: wrong role shows the same Not Found as a missing record (no admin UI).
    expect(await screen.findByRole("heading", { name: /couldn't find that page/i })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Admin" })).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalledWith("/cases");
  });

  it("H5-T6 a session established after login stays on the protected page", async () => {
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
      expect(replace).toHaveBeenCalled();
      const dest = String(replace.mock.calls[0]?.[0] ?? "");
      expect(dest.startsWith("/login")).toBe(true);
    });
    replace.mockClear();

    publishSessionEstablished({
      id: "u1",
      role: "CUSTOMER",
      email: "customer.a@example.test",
    });

    expect(screen.getByRole("heading", { name: "My cases" })).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
