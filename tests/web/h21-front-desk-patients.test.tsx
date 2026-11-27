import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeskPatientDemographics } from "@/components/desk/DeskPatientDemographics";
import { InsuranceRevealDialog } from "@/components/desk/InsuranceRevealDialog";
import { PatientSearchPanel } from "@/components/desk/PatientSearchPanel";
import { RegisterPatientForm } from "@/components/desk/RegisterPatientForm";
import { REVEAL_VISIBLE_SECONDS } from "@/lib/reveal-format";
import type { FrontDeskPatientView } from "@/client/api/healthcare";
import { __setQueryClientForTests, createAppQueryClient } from "@/client/api";

const push = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push,
    replace: vi.fn(),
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

const patient: FrontDeskPatientView = {
  id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
  mrn: "MRN-TEST-000099",
  legalName: "Desk Patient",
  dateOfBirth: "1991-02-03",
  phone: "+15555550111",
  email: "desk.patient@example.test",
  address: { line1: "2 Desk St", city: "Springfield", country: "US" },
  insuranceMemberIdLast4: "9876",
  emergencyContact: { name: "EC Name", phone: "+15555550222" },
  status: "ACTIVE",
  version: 2,
};

describe("H21 front desk patients", () => {
  beforeEach(() => {
    push.mockReset();
    refresh.mockReset();
    __setQueryClientForTests(createAppQueryClient());
    vi.useRealTimers();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
    __setQueryClientForTests(null);
  });

  it("H21-T1 (HC-29) search never changes the URL; terms absent from history and console", async () => {
    const user = userEvent.setup();
    const hrefBefore = window.location.href;
    const pushState = vi.spyOn(window.history, "pushState");
    const replaceState = vi.spyOn(window.history, "replaceState");
    const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});
    const consoleInfo = vi.spyOn(console, "info").mockImplementation(() => {});
    const consoleDebug = vi.spyOn(console, "debug").mockImplementation(() => {});

    const secretName = "SecretSearchName";
    const secretMrn = "MRN-SECRET-SEARCH";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        expect(String(_input)).toContain("/api/patients/search");
        expect((init as RequestInit).method).toBe("POST");
        const body = JSON.parse(String((init as RequestInit).body));
        expect(body.name).toBe(secretName);
        return jsonResponse(200, [
          {
            id: patient.id,
            legalName: "Hit",
            mrn: "MRN-TEST-000001",
            dateOfBirth: "1990-01-01",
          },
        ]);
      }),
    );

    render(<PatientSearchPanel />);
    await user.type(screen.getByTestId("search-name"), secretName);
    await user.type(screen.getByTestId("search-dob"), "1990-01-01");
    await user.click(screen.getByTestId("search-submit"));

    await waitFor(() => {
      expect(screen.getByTestId("search-results")).toBeInTheDocument();
    });

    expect(window.location.href).toBe(hrefBefore);
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();

    const logged = [...consoleLog.mock.calls, ...consoleInfo.mock.calls, ...consoleDebug.mock.calls]
      .map((c) => c.map(String).join(" "))
      .join("\n");
    expect(logged).not.toContain(secretName);
    expect(logged).not.toContain(secretMrn);
  });

  it("H21-T2 (HC-16) concurrent edit → 409 message with reload latest and no silent overwrite", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(409, {
          error: { code: "CONFLICT", message: "stale_version", requestId: "r" },
        }),
      ),
    );

    render(<DeskPatientDemographics initial={patient} intakeStatus="not_started" />);
    await user.clear(screen.getByTestId("desk-phone"));
    await user.type(screen.getByTestId("desk-phone"), "+15555550999");
    await user.click(screen.getByTestId("desk-patient-save"));

    await waitFor(() => {
      expect(screen.getByTestId("desk-patient-error")).toHaveTextContent(/reload/i);
    });
    expect(screen.getByTestId("reload-latest")).toBeInTheDocument();
    expect(screen.getByTestId("desk-phone")).toHaveValue("+15555550999");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("H21-T3 reveal requires reason ≥ 10 chars; value removed from DOM after 30 s", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const memberId = "INS-FULL-MEMBER-9911";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(200, { insuranceMemberId: memberId, last4: "9911" }),
      ),
    );

    render(
      <InsuranceRevealDialog open patientId={patient.id} onClose={vi.fn()} />,
    );

    expect(screen.getByTestId("reveal-submit")).toBeDisabled();
    await user.type(screen.getByTestId("reveal-reason"), "short");
    expect(screen.getByTestId("reveal-submit")).toBeDisabled();

    await user.clear(screen.getByTestId("reveal-reason"));
    await user.type(screen.getByTestId("reveal-reason"), "Verify insurance at check-in");
    await user.click(screen.getByTestId("reveal-submit"));

    await waitFor(() => {
      expect(screen.getByTestId("revealed-value")).toHaveTextContent(memberId);
    });

    await act(async () => {
      vi.advanceTimersByTime((REVEAL_VISIBLE_SECONDS + 1) * 1000);
    });

    await waitFor(() => {
      expect(screen.queryByTestId("revealed-value")).not.toBeInTheDocument();
    });
    expect(document.body.textContent).not.toContain(memberId);
  });

  it("H21-T4 (HC-05) front-desk patient page contains no intake clinical text (seeded canary absent)", () => {
    const canary = "PHI-CANARY-MED-7731";
    render(<DeskPatientDemographics initial={patient} intakeStatus="received" />);
    expect(screen.getByTestId("intake-status")).toHaveTextContent("Received ✓");
    expect(screen.getByTestId("desk-patient-demographics").innerHTML).not.toContain(canary);
    expect(screen.getByTestId("desk-patient-demographics").textContent).not.toMatch(
      /reasonForVisit|symptoms|medications|allergies|clinicalEnc/i,
    );
  });

  it("H21-T5 registration success → navigates to the new patient page by opaque ID", async () => {
    const user = userEvent.setup();
    const newId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(201, {
          ...patient,
          id: newId,
          version: 1,
        }),
      ),
    );

    render(<RegisterPatientForm />);
    await user.type(screen.getByTestId("reg-legal-name"), "New Patient");
    await user.type(screen.getByTestId("reg-dob"), "1995-05-05");
    await user.click(screen.getByTestId("reg-submit"));

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith(`/desk/patients/${newId}`);
    });
  });
});
