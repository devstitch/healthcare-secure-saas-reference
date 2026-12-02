import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeskIdInsuranceDocs } from "@/components/desk/DeskIdInsuranceDocs";
import { ScheduleBoard } from "@/components/desk/ScheduleBoard";
import { deskAppointmentAllowedActions } from "@/lib/appointment-actions";
import type { AppointmentView, PatientDocumentView } from "@/client/api/healthcare";
import { FRONT_DESK_UPLOAD_CATEGORIES } from "@/client/api/healthcare";
import { __setQueryClientForTests, createAppQueryClient } from "@/client/api";

const refresh = vi.fn();
const push = vi.fn();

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

const clinicians = [
  { id: "cccccccc-cccc-4ccc-8ccc-cccccccccc01", displayName: "CL-1" },
  { id: "cccccccc-cccc-4ccc-8ccc-cccccccccc02", displayName: "CL-2" },
];

function appt(status: string, id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"): AppointmentView {
  return {
    id,
    scheduledAt: "2026-01-15T15:00:00.000Z",
    status,
    clinicianId: clinicians[0]!.id,
    version: 1,
    durationMin: 30,
    visitType: "FOLLOW_UP",
    patient: {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
      mrn: "MRN-TEST-000001",
      legalName: "Patient A",
    },
  };
}

describe("H22 desk schedule & ID docs", () => {
  beforeEach(() => {
    refresh.mockReset();
    push.mockReset();
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H22-T1 status buttons match allowedActions for each status", () => {
    expect(deskAppointmentAllowedActions("REQUESTED")).toEqual(["SCHEDULE", "CANCEL"]);
    expect(deskAppointmentAllowedActions("SCHEDULED")).toEqual([
      "CHECK_IN",
      "CANCEL",
      "NO_SHOW",
    ]);
    expect(deskAppointmentAllowedActions("CHECKED_IN")).toEqual([]);
    expect(deskAppointmentAllowedActions("COMPLETED")).toEqual([]);

    render(
      <ScheduleBoard
        initialItems={[appt("REQUESTED")]}
        clinicians={clinicians}
        initialFrom="2026-01-15"
        initialTo="2026-01-15"
        headingFrom="2026-01-15"
        headingTo="2026-01-15"
        initialClinicianId=""
      />,
    );
    const row = screen.getByTestId("schedule-row");
    expect(within(row).getByTestId("appt-action-SCHEDULE")).toBeInTheDocument();
    expect(within(row).getByTestId("appt-action-CANCEL")).toBeInTheDocument();
    expect(within(row).queryByTestId("appt-action-CHECK_IN")).not.toBeInTheDocument();
    cleanup();

    render(
      <ScheduleBoard
        initialItems={[appt("SCHEDULED")]}
        clinicians={clinicians}
        initialFrom="2026-01-15"
        initialTo="2026-01-15"
        headingFrom="2026-01-15"
        headingTo="2026-01-15"
        initialClinicianId=""
      />,
    );
    const scheduled = screen.getByTestId("schedule-row");
    expect(within(scheduled).getByTestId("appt-action-CHECK_IN")).toBeInTheDocument();
    expect(within(scheduled).getByTestId("appt-action-NO_SHOW")).toBeInTheDocument();
    expect(within(scheduled).getByTestId("appt-reschedule")).toBeInTheDocument();
    expect(within(scheduled).getByText(/Follow-up/)).toBeInTheDocument();
  });

  it("H22-T2 (HC-06) category select offers only ID_CARD / INSURANCE_CARD", () => {
    render(
      <DeskIdInsuranceDocs patientId="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1" initial={[]} />,
    );
    const select = screen.getByTestId("desk-doc-category") as HTMLSelectElement;
    const values = Array.from(select.options).map((o) => o.value);
    expect(values).toEqual(FRONT_DESK_UPLOAD_CATEGORIES.map((c) => c.value));
    expect(values).not.toContain("LAB_RESULT");
    expect(values).not.toContain("OTHER_CLINICAL");
  });

  it("H22-T3 (HC-05) no lab/referral documents appear even if a malformed mock returns them", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});
    const malformed: PatientDocumentView[] = [
      {
        id: "11111111-1111-4111-8111-111111111101",
        category: "ID_CARD",
        mimeType: "application/pdf",
        sizeBytes: 100,
        scanStatus: "CLEAN",
        sharedWithPatient: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "11111111-1111-4111-8111-111111111102",
        category: "LAB_RESULT",
        mimeType: "application/pdf",
        sizeBytes: 100,
        scanStatus: "CLEAN",
        sharedWithPatient: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "11111111-1111-4111-8111-111111111103",
        category: "REFERRAL",
        mimeType: "application/pdf",
        sizeBytes: 100,
        scanStatus: "CLEAN",
        sharedWithPatient: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ];

    render(
      <DeskIdInsuranceDocs
        patientId="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1"
        initial={malformed}
      />,
    );

    const rows = screen.getAllByTestId("desk-doc-row");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveAttribute("data-category", "ID_CARD");
    expect(screen.getByTestId("desk-id-insurance-docs").textContent).not.toMatch(
      /LAB_RESULT|REFERRAL|lab result/i,
    );
    expect(consoleLog).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("H22-T4 reschedule conflict (409) handled", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(409, {
          error: { code: "CONFLICT", message: "stale_version", requestId: "r" },
        }),
      ),
    );

    render(
      <ScheduleBoard
        initialItems={[appt("SCHEDULED")]}
        clinicians={clinicians}
        initialFrom="2026-01-15"
        initialTo="2026-01-15"
        headingFrom="2026-01-15"
        headingTo="2026-01-15"
        initialClinicianId=""
      />,
    );

    await user.click(screen.getByTestId("appt-reschedule"));
    await user.clear(screen.getByTestId("reschedule-when"));
    await user.type(screen.getByTestId("reschedule-when"), "2026-01-16T10:00");
    await user.click(screen.getByTestId("reschedule-submit"));

    await waitFor(() => {
      expect(screen.getByTestId("reschedule-error")).toHaveTextContent(/reload/i);
    });
    expect(screen.getByTestId("reschedule-reload")).toBeInTheDocument();
  });
});
