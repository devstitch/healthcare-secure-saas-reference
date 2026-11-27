import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __setQueryClientForTests,
  createAppQueryClient,
} from "@/client/api";
import { RequireRole } from "@/components/auth/RequireRole";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { PrivacyAuditExplorer } from "@/components/privacy/PrivacyAuditExplorer";
import { PrivacyChainStatus } from "@/components/privacy/PrivacyChainStatus";
import { PrivacyEmergencyQueue } from "@/components/privacy/PrivacyEmergencyQueue";
import type { SessionRole } from "@/client/session";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => "/privacy/audit",
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const patientId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
const grantId = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1";
const mrn = "MRN-TEST-000042";

const mockPo = {
  id: "po-1",
  email: "privacy@example.test",
  displayName: "Privacy Officer",
  role: "PRIVACY_OFFICER" as const,
};

function renderWithPo(ui: React.ReactElement, fetchImpl?: typeof fetch) {
  const client = createAppQueryClient();
  __setQueryClientForTests(client);
  if (fetchImpl) vi.stubGlobal("fetch", fetchImpl);
  return render(
    <QueryClientProvider client={client}>
      <SessionProvider initialUser={mockPo}>{ui}</SessionProvider>
    </QueryClientProvider>,
  );
}

describe("H29 privacy officer tools", () => {
  beforeEach(() => {
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H29-T1 (HC-12) filters drive POST/params without PHI in the URL", async () => {
    const user = userEvent.setup();
    const urls: string[] = [];
    const methods: string[] = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      urls.push(url);
      methods.push(init?.method ?? "GET");
      if (url.includes("/api/patients/search") && (init?.method ?? "GET") === "POST") {
        return jsonResponse(200, [{ id: patientId, legalName: "Patient Forty-Two", mrn }]);
      }
      if (url.includes("/api/privacy/audit")) {
        expect(url).not.toContain(mrn);
        expect(url).not.toMatch(/name=|dob=/i);
        const u = new URL(url, "http://localhost");
        expect(u.searchParams.get("patientId")).toBe(patientId);
        return jsonResponse(200, {
          items: [
            {
              id: "evt-1",
              at: "2026-11-01T12:00:00.000Z",
              actorId: "u1",
              actorRole: "CLINICIAN",
              action: "PHI_VIEWED",
              resourceType: "patient",
              resourceId: patientId,
              patientId,
              outcome: "ALLOW",
              emergency: false,
              sections: ["demographics"],
              fieldNames: null,
              reason: null,
            },
          ],
          page: 1,
          size: 20,
          total: 1,
        });
      }
      return jsonResponse(404, { error: { code: "NOT_FOUND", message: "x", requestId: "r" } });
    });

    renderWithPo(<PrivacyAuditExplorer />, fetchMock);

    await waitFor(() => expect(screen.getByTestId("privacy-audit-table")).toBeInTheDocument());

    await user.type(screen.getByTestId("privacy-audit-mrn"), mrn);
    await user.click(screen.getByTestId("privacy-audit-mrn-lookup"));
    await waitFor(() =>
      expect(screen.getByTestId("privacy-audit-patient-chip")).toHaveTextContent(mrn),
    );

    await user.click(screen.getByTestId("privacy-audit-apply"));

    await waitFor(() => {
      const searchPosts = urls.filter(
        (u, i) => u.includes("/api/patients/search") && methods[i] === "POST",
      );
      expect(searchPosts.length).toBeGreaterThanOrEqual(1);
      const auditGets = urls.filter(
        (u, i) => u.includes("/api/privacy/audit") && methods[i] === "GET",
      );
      expect(auditGets.some((u) => u.includes(`patientId=${patientId}`))).toBe(true);
      expect(urls.every((u) => !u.includes(mrn) || u.includes("/api/patients/search"))).toBe(
        true,
      );
    });

    // Page route stays PHI-free (component under /privacy/audit; no router push with MRN).
    expect(window.location.pathname).not.toContain(mrn);
  });

  it("H29-T2 review submission updates the queue and requires notes for INAPPROPRIATE", async () => {
    const user = userEvent.setup();
    let reviewed = false;

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/privacy/emergency-access") && method === "GET" && !url.includes("/review")) {
        if (reviewed) return jsonResponse(200, []);
        return jsonResponse(200, [
          {
            id: grantId,
            actorDisplayName: "Dr. Lee",
            actorRole: "CLINICIAN",
            patient: { id: patientId, mrn, legalName: "Patient Forty-Two" },
            reason: "Acute chest pain — needs chart now for triage",
            expiresAt: "2026-11-26T18:00:00.000Z",
            createdAt: "2026-11-26T17:00:00.000Z",
            reviewStatus: "PENDING",
          },
        ]);
      }
      if (url.includes("/api/privacy/audit")) {
        return jsonResponse(200, { items: [], page: 1, size: 100, total: 0 });
      }
      if (url.includes(`/api/privacy/emergency-access/${grantId}/review`) && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          outcome?: string;
          notes?: string;
        };
        if (body.outcome === "INAPPROPRIATE" && !body.notes) {
          return jsonResponse(400, {
            error: {
              code: "VALIDATION_FAILED",
              message: "notes_required",
              requestId: "r",
              fields: [{ path: "notes", issue: "required" }],
            },
          });
        }
        reviewed = true;
        return jsonResponse(200, { id: grantId, reviewStatus: body.outcome });
      }
      return jsonResponse(404, { error: { code: "NOT_FOUND", message: "x", requestId: "r" } });
    });

    renderWithPo(<PrivacyEmergencyQueue />, fetchMock);

    await waitFor(() => expect(screen.getByTestId("privacy-emergency-item")).toBeInTheDocument());
    await user.click(screen.getByTestId("privacy-em-toggle"));
    await waitFor(() => expect(screen.getByTestId("privacy-em-submit")).toBeInTheDocument());

    await user.click(screen.getByTestId("privacy-em-outcome-INAPPROPRIATE"));
    await user.click(screen.getByTestId("privacy-em-submit"));
    expect(await screen.findByTestId("privacy-em-error")).toHaveTextContent(/notes are required/i);

    await user.type(screen.getByTestId("privacy-em-notes"), "No clinical emergency; pattern of misuse.");
    await user.click(screen.getByTestId("privacy-em-submit"));

    await waitFor(() =>
      expect(screen.getByTestId("privacy-emergency-empty")).toBeInTheDocument(),
    );
  });

  it("H29-T3 (HC-13) chain status shows failure state from a mocked failed verification", async () => {
    render(
      <PrivacyChainStatus
        load={async () => ({
          ok: false,
          verifiedUpTo: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          at: "2026-11-01T10:00:00.000Z",
        })}
      />,
    );

    const alert = await screen.findByTestId("chain-status-failed");
    expect(alert).toHaveAttribute("role", "alert");
    expect(within(alert).getByText(/verification failed/i)).toBeInTheDocument();
  });

  it("H29-T4 other roles cannot reach /privacy/* (Not Found)", async () => {
    const foreignRoles: SessionRole[] = ["PATIENT", "FRONT_DESK", "CLINICIAN", "ADMIN"];
    for (const role of foreignRoles) {
      cleanup();
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          jsonResponse(200, {
            id: `u-${role}`,
            email: `${role.toLowerCase()}@example.test`,
            displayName: role,
            role,
          }),
        ),
      );

      render(
        <SessionProvider>
          <RequireRole allowed={["PRIVACY_OFFICER"]}>
            <h1>Privacy audit</h1>
            <p data-testid="privacy-secret">should-not-render</p>
          </RequireRole>
        </SessionProvider>,
      );

      expect(
        await screen.findByRole("heading", { name: /couldn't find that page/i }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Privacy audit" })).not.toBeInTheDocument();
      expect(screen.queryByTestId("privacy-secret")).not.toBeInTheDocument();
    }
  });
});
