import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __setQueryClientForTests,
  createAppQueryClient,
} from "@/client/api";
import { AdminCareTeamPanel } from "@/components/admin/AdminCareTeamPanel";
import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { mockAdminUsers, mockMeAdmin } from "@/mocks/fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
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

const patientId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
const canaries = {
  dob: "1990-04-12",
  phone: "+14155550147",
  clinical: "reasonForVisit-CANARY",
  document: "LAB_RESULT_CANARY.pdf",
};

function renderWithSession(ui: React.ReactElement, fetchImpl?: typeof fetch) {
  const client = createAppQueryClient();
  __setQueryClientForTests(client);
  if (fetchImpl) vi.stubGlobal("fetch", fetchImpl);
  return render(
    <QueryClientProvider client={client}>
      <SessionProvider initialUser={{ ...mockMeAdmin, role: "ADMIN" }}>
        {ui}
      </SessionProvider>
    </QueryClientProvider>,
  );
}

describe("H28 admin healthcare console", () => {
  beforeEach(() => {
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H28-T1 (HC-07) admin pages render no DOB, contact, clinical or document data", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/admin/patients/lookup")) {
        // ADR-011: admin lookup returns the admin ref, not a search list.
        return jsonResponse(200, {
          id: patientId,
          legalName: "Patient A",
          mrn: "MRN-TEST-000001",
          legalHold: false,
        });
      }
      if (url.includes("/api/admin/care-team")) {
        return jsonResponse(200, {
          patient: {
            id: patientId,
            legalName: "Patient A",
            mrn: "MRN-TEST-000001",
            legalHold: false,
          },
          assignments: [],
        });
      }
      return jsonResponse(404, { error: { code: "NOT_FOUND", message: "x", requestId: "r" } });
    });

    const clinicians = mockAdminUsers.filter((u) => u.role === "CLINICIAN");
    const { container } = renderWithSession(
      <AdminCareTeamPanel initialClinicians={clinicians} />,
      fetchMock,
    );

    await user.type(screen.getByTestId("admin-pt-name"), "Patient A");
    await user.type(screen.getByTestId("admin-pt-mrn"), "MRN-TEST-000001");
    await user.click(screen.getByTestId("admin-pt-lookup"));
    await waitFor(() => expect(screen.getByTestId("admin-patient-ref")).toBeInTheDocument());

    const html = container.innerHTML;
    expect(html).not.toContain(canaries.dob);
    expect(html).not.toContain(canaries.phone);
    expect(html).not.toContain(canaries.clinical);
    expect(html).not.toContain(canaries.document);
    expect(html).not.toMatch(/dateOfBirth|insuranceMemberId|emergencyContact/i);
    expect(screen.getByTestId("admin-patient-name")).toHaveTextContent("Patient A");
    expect(screen.getByTestId("admin-patient-mrn")).toHaveTextContent("MRN-TEST-000001");
  });

  it("H28-T2 (HC-11) every sensitive action opens StepUpDialog", async () => {
    const user = userEvent.setup();
    const stepUpBody = {
      error: { code: "STEP_UP_REQUIRED", message: "step up", requestId: "r" },
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/me")) return jsonResponse(200, mockMeAdmin);
      if (url.includes("/api/admin/users") && method === "GET") {
        return jsonResponse(200, { items: mockAdminUsers });
      }
      if (url.includes("/mfa-reset") && method === "POST") {
        return jsonResponse(403, stepUpBody);
      }
      if (url.includes("/api/admin/users/") && method === "PATCH") {
        return jsonResponse(403, stepUpBody);
      }
      if (url.includes("/api/admin/care-team") && method === "POST") {
        return jsonResponse(403, stepUpBody);
      }
      if (url.includes("/api/admin/patients/") && url.includes("legal-hold")) {
        return jsonResponse(403, stepUpBody);
      }
      if (url.includes("/api/admin/patients/lookup")) {
        // ADR-011: admin lookup returns the admin ref, not a search list.
        return jsonResponse(200, {
          id: patientId,
          legalName: "Patient A",
          mrn: "MRN-TEST-000001",
          legalHold: false,
        });
      }
      if (url.includes("/api/admin/care-team?") || (url.includes("/api/admin/care-team") && method === "GET")) {
        return jsonResponse(200, {
          patient: {
            id: patientId,
            legalName: "Patient A",
            mrn: "MRN-TEST-000001",
            legalHold: false,
          },
          assignments: [],
        });
      }
      return jsonResponse(404, { error: { code: "NOT_FOUND", message: "x", requestId: "r" } });
    });

    renderWithSession(
      <AdminUsersPanel initialItems={mockAdminUsers.filter((u) => u.role !== "PATIENT")} />,
      fetchMock,
    );

    const otherRow = screen.getAllByTestId("user-row")[0]!;
    await user.selectOptions(within(otherRow).getByTestId("role-select"), "FRONT_DESK");
    await waitFor(() => expect(screen.getByTestId("step-up-dialog")).toBeInTheDocument());
    cleanup();

    renderWithSession(
      <AdminUsersPanel initialItems={mockAdminUsers.filter((u) => u.role !== "PATIENT")} />,
      fetchMock,
    );
    const row = screen.getAllByTestId("user-row")[0]!;
    await user.click(within(row).getByTestId("mfa-reset"));
    await waitFor(() => expect(screen.getByTestId("step-up-dialog")).toBeInTheDocument());
    cleanup();

    const clinicians = mockAdminUsers.filter((u) => u.role === "CLINICIAN");
    renderWithSession(<AdminCareTeamPanel initialClinicians={clinicians} />, fetchMock);
    await user.type(screen.getByTestId("admin-pt-name"), "Patient A");
    await user.type(screen.getByTestId("admin-pt-mrn"), "MRN-TEST-000001");
    await user.click(screen.getByTestId("admin-pt-lookup"));
    await waitFor(() => expect(screen.getByTestId("care-clinician")).toBeInTheDocument());
    const active = clinicians.find((c) => c.isActive)!;
    await user.selectOptions(screen.getByTestId("care-clinician"), active.id);
    await user.click(screen.getByTestId("care-assign"));
    await waitFor(() => expect(screen.getByTestId("step-up-dialog")).toBeInTheDocument());
    cleanup();

    renderWithSession(<AdminCareTeamPanel initialClinicians={clinicians} />, fetchMock);
    await user.type(screen.getByTestId("admin-pt-name"), "Patient A");
    await user.type(screen.getByTestId("admin-pt-mrn"), "MRN-TEST-000001");
    await user.click(screen.getByTestId("admin-pt-lookup"));
    await waitFor(() => expect(screen.getByTestId("legal-hold-reason")).toBeInTheDocument());
    await user.type(screen.getByTestId("legal-hold-reason"), "Investigation hold reason");
    await user.click(screen.getByTestId("legal-hold-set"));
    await waitFor(() => expect(screen.getByTestId("step-up-dialog")).toBeInTheDocument());
  });

  it("H28-T3 clinician picker lists only active CLINICIAN users", async () => {
    const user = userEvent.setup();
    const clinicians = mockAdminUsers.filter((u) => u.role === "CLINICIAN");
    renderWithSession(
      <AdminCareTeamPanel initialClinicians={clinicians} />,
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/admin/patients/lookup")) {
          // ADR-011: admin lookup returns the admin ref, not a search list.
          return jsonResponse(200, {
            id: patientId,
            legalName: "Patient A",
            mrn: "MRN-TEST-000001",
            legalHold: false,
          });
        }
        if (url.includes("/api/admin/care-team")) {
          return jsonResponse(200, {
            patient: {
              id: patientId,
              legalName: "Patient A",
              mrn: "MRN-TEST-000001",
              legalHold: false,
            },
            assignments: [],
          });
        }
        return jsonResponse(404, { error: { code: "NOT_FOUND", message: "x", requestId: "r" } });
      }),
    );

    await user.type(screen.getByTestId("admin-pt-name"), "Patient A");
    await user.type(screen.getByTestId("admin-pt-mrn"), "MRN-TEST-000001");
    await user.click(screen.getByTestId("admin-pt-lookup"));
    await waitFor(() => expect(screen.getByTestId("care-clinician")).toBeInTheDocument());

    const options = within(screen.getByTestId("care-clinician")).getAllByTestId(
      "care-clinician-option",
    );
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent("team");
    expect(screen.getByTestId("care-clinician").textContent).not.toMatch(/admin|inactive|patient/i);
  });

  it("H28-T4 own-row role/deactivate/MFA controls disabled", () => {
    renderWithSession(
      <AdminUsersPanel initialItems={mockAdminUsers.filter((u) => u.role !== "PATIENT")} />,
    );

    const self = screen.getByTestId("user-row-self");
    expect(within(self).getByTestId("role-select-self")).toBeInTheDocument();
    expect(within(self).queryByTestId("role-select")).toBeNull();
    expect(within(self).getByTestId("deactivate-self")).toBeDisabled();
    expect(within(self).getByTestId("mfa-reset-self")).toBeDisabled();
  });
});
