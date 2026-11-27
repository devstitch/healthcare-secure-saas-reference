import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __setQueryClientForTests,
  createAppQueryClient,
  getQueryClient,
} from "@/client/api";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { SessionProvider } from "@/components/providers/SessionProvider";

const replace = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace,
    refresh,
    prefetch: vi.fn(),
  }),
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("H17 logout clears PHI state", () => {
  beforeEach(() => {
    replace.mockReset();
    refresh.mockReset();
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H17-T7 (HC-23) logout clears client cache and routes to login (no PHI left in query cache)", async () => {
    const user = userEvent.setup();
    getQueryClient().setQueryData(["chart", "patient-a"], {
      legalName: "PHI-CANARY-NAME",
      mrn: "MRN-TEST-000001",
    });
    expect(getQueryClient().getQueryData(["chart", "patient-a"])).toBeTruthy();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/auth/logout")) return new Response(null, { status: 204 });
        if (url.includes("/api/me")) {
          return jsonResponse(200, {
            id: "u1",
            email: "cl@example.test",
            displayName: "Clinician",
            role: "CLINICIAN",
            idleTimeoutSeconds: 900,
          });
        }
        return jsonResponse(500, { error: { code: "INTERNAL", message: "nope", requestId: "r" } });
      }),
    );

    render(
      <SessionProvider
        initialUser={{
          id: "u1",
          role: "CLINICIAN",
          displayName: "Clinician",
          idleTimeoutSeconds: 900,
        }}
      >
        <div data-phi>PHI-CANARY-NAME</div>
        <LogoutButton />
      </SessionProvider>,
    );

    await user.click(screen.getByRole("button", { name: /sign out|log out/i }));

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/login");
    });
    expect(getQueryClient().getQueryCache().getAll()).toHaveLength(0);
    expect(refresh).toHaveBeenCalled();
  });
});
