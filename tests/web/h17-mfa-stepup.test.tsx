import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  __setQueryClientForTests,
  createAppQueryClient,
} from "@/client/api";
import { MfaEnrollForm } from "@/components/auth/MfaEnrollForm";
import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { mockAdminUsers, mockMeAdmin } from "@/mocks/fixtures";

const push = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push,
    replace: vi.fn(),
    refresh,
    prefetch: vi.fn(),
  }),
  usePathname: () => "/admin/users",
}));

vi.mock("@/components/auth/MfaQrCode", () => ({
  MfaQrCode: ({ otpauthUri }: { otpauthUri: string }) => (
    <div data-testid="mfa-qr" data-otpauth={otpauthUri}>
      local-qr
    </div>
  ),
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("H17 MFA & step-up", () => {
  beforeEach(() => {
    push.mockReset();
    refresh.mockReset();
    __setQueryClientForTests(createAppQueryClient());
    try {
      window.localStorage?.clear();
      window.sessionStorage?.clear();
    } catch {
      // jsdom may deny storage in some setups
    }
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H17-T2 QR generated from otpauth URI locally (no external QR host in markup)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/auth/mfa/enroll")) {
          return jsonResponse(200, {
            otpauthUri: "otpauth://totp/SecureFlow:cl@example.test?secret=JBSWY3DPEHPK3PXP&issuer=SecureFlow",
            recoveryCodes: ["aa".repeat(16), "bb".repeat(16)],
          });
        }
        return jsonResponse(500, { error: { code: "INTERNAL", message: "nope", requestId: "r" } });
      }),
    );

    render(<MfaEnrollForm />);
    expect(await screen.findByTestId("mfa-qr")).toBeInTheDocument();
    expect(screen.getByTestId("mfa-qr").getAttribute("data-otpauth")).toMatch(/^otpauth:\/\//);
    expect(document.documentElement.innerHTML).not.toMatch(/api\.qrserver|chart\.googleapis|qr\?/i);
  });

  it("H17-T3 recovery codes not in localStorage/sessionStorage/DOM after confirmation", async () => {
    const user = userEvent.setup();
    const codes = ["deadbeef".repeat(4), "cafebabe".repeat(4)];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/auth/mfa/enroll")) {
          return jsonResponse(200, {
            otpauthUri: "otpauth://totp/SecureFlow:x?secret=JBSWY3DPEHPK3PXP&issuer=SecureFlow",
            recoveryCodes: codes,
          });
        }
        if (url.includes("/api/auth/mfa/verify")) return jsonResponse(200, { ok: true });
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

    render(<MfaEnrollForm />);
    await screen.findByTestId("mfa-enroll-form");
    await user.type(screen.getByTestId("mfa-enroll-code"), "123456");
    await user.click(screen.getByTestId("mfa-enroll-submit"));
    await screen.findByTestId("mfa-recovery-step");
    expect(screen.getByTestId("mfa-recovery-codes").textContent).toContain(codes[0]!);

    await user.click(screen.getByTestId("mfa-recovery-confirm"));
    await user.click(screen.getByTestId("mfa-recovery-continue"));

    await waitFor(() => {
      expect(push).toHaveBeenCalled();
    });
    expect(screen.queryByTestId("mfa-recovery-codes")).not.toBeInTheDocument();
    expect(window.localStorage?.getItem(codes[0]!) ?? null).toBeNull();
    expect(window.sessionStorage?.getItem(codes[0]!) ?? null).toBeNull();
    const storageDump = `${JSON.stringify(window.localStorage)} ${JSON.stringify(window.sessionStorage)}`;
    for (const c of codes) {
      expect(document.body.textContent ?? "").not.toContain(c);
      expect(storageDump).not.toContain(c);
    }
  });

  it("H17-T4 (HC-11) role change triggers StepUpDialog; after success the action completes", async () => {
    const user = userEvent.setup();
    let steppedUp = false;
    const target = mockAdminUsers.find((u) => u.id !== mockMeAdmin.id)!;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/api/me")) return jsonResponse(200, mockMeAdmin);
        if (url.includes("/api/admin/users") && (!init?.method || init.method === "GET")) {
          return jsonResponse(200, { items: mockAdminUsers });
        }
        if (url.includes("/api/auth/step-up") && init?.method === "POST") {
          steppedUp = true;
          return jsonResponse(200, { ok: true });
        }
        if (url.includes(`/api/admin/users/${target.id}`) && init?.method === "PATCH") {
          if (!steppedUp) {
            return jsonResponse(403, {
              error: { code: "STEP_UP_REQUIRED", message: "Step-up required", requestId: "s" },
            });
          }
          const body = JSON.parse(String(init.body)) as { role?: string };
          return jsonResponse(200, { ...target, role: body.role ?? target.role });
        }
        return jsonResponse(500, { error: { code: "INTERNAL", message: "nope", requestId: "r" } });
      }),
    );

    const client = createAppQueryClient();
    __setQueryClientForTests(client);
    render(
      <QueryClientProvider client={client}>
        <SessionProvider
          initialUser={{
            id: mockMeAdmin.id,
            role: "ADMIN",
            displayName: mockMeAdmin.displayName,
            email: mockMeAdmin.email,
            idleTimeoutSeconds: 900,
          }}
        >
          <AdminUsersPanel initialItems={mockAdminUsers} />
        </SessionProvider>
      </QueryClientProvider>,
    );

    await screen.findByTestId("admin-users-panel");
    const selects = screen.getAllByTestId("role-select");
    const select = selects[0]!;
    await user.selectOptions(select, "FRONT_DESK");

    expect(await screen.findByTestId("step-up-dialog")).toBeInTheDocument();
    await user.type(screen.getByTestId("step-up-password"), "CorrectHorseBattery!");
    await user.type(screen.getByTestId("step-up-code"), "123456");
    await user.click(screen.getByTestId("step-up-submit"));

    await waitFor(() => {
      expect(screen.queryByTestId("step-up-dialog")).not.toBeInTheDocument();
    });
    expect(steppedUp).toBe(true);
    expect(select).toHaveValue("FRONT_DESK");
  });
});
