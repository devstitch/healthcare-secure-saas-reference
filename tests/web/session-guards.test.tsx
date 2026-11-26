import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { publishSessionEstablished } from "@/client/session-sync";
import type { SessionRole } from "@/client/session";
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

const AREA: Record<SessionRole, { allowed: SessionRole[]; foreignHeading: string }> = {
  PATIENT: { allowed: ["PATIENT"], foreignHeading: "My care" },
  FRONT_DESK: { allowed: ["FRONT_DESK"], foreignHeading: "Front desk" },
  CLINICIAN: { allowed: ["CLINICIAN"], foreignHeading: "My patients" },
  ADMIN: { allowed: ["ADMIN"], foreignHeading: "Administration" },
  PRIVACY_OFFICER: { allowed: ["PRIVACY_OFFICER"], foreignHeading: "Privacy" },
};

const ALL_ROLES = Object.keys(AREA) as SessionRole[];

describe("H5 / H16 session route guards", () => {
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

  it("H5-T1 unauthenticated user visiting a protected route → /login", async () => {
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
        <RequireRole allowed={["PATIENT"]}>
          <h1>My care</h1>
        </RequireRole>
      </SessionProvider>,
    );

    await waitFor(() => {
      expect(replace).toHaveBeenCalled();
      const dest = String(replace.mock.calls[0]?.[0] ?? "");
      expect(dest.startsWith("/login")).toBe(true);
    });
    expect(screen.queryByRole("heading", { name: "My care" })).not.toBeInTheDocument();
  });

  it("H5-T2 PATIENT visiting /admin → Not Found (no admin UI rendered first)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(200, {
          id: "u1",
          email: "customer@example.test",
          displayName: "Patient One",
          role: "PATIENT",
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

    expect(await screen.findByRole("heading", { name: /couldn't find that page/i })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Admin" })).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalledWith("/portal");
  });

  it("H16-T2 each role opening another role's area → Not Found, no foreign markup", async () => {
    for (const actor of ALL_ROLES) {
      for (const area of ALL_ROLES) {
        if (actor === area) continue;
        cleanup();
        vi.stubGlobal(
          "fetch",
          vi.fn(async () =>
            jsonResponse(200, {
              id: `u-${actor}`,
              email: `${actor.toLowerCase()}@example.test`,
              displayName: actor,
              role: actor,
            }),
          ),
        );

        const { foreignHeading, allowed } = AREA[area];
        render(
          <SessionProvider>
            <RequireRole allowed={allowed}>
              <h1>{foreignHeading}</h1>
              <p data-testid={`foreign-${area}`}>secret-{area}</p>
            </RequireRole>
          </SessionProvider>,
        );

        expect(
          await screen.findByRole("heading", { name: /couldn't find that page/i }),
        ).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: foreignHeading })).not.toBeInTheDocument();
        expect(screen.queryByTestId(`foreign-${area}`)).not.toBeInTheDocument();
      }
    }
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
        <RequireRole allowed={["PATIENT"]}>
          <h1>My care</h1>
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
      role: "PATIENT",
      displayName: "Patient A",
      email: "customer.a@example.test",
    });

    expect(screen.getByRole("heading", { name: "My care" })).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
