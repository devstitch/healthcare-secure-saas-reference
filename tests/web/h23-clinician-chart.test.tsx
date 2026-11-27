import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PatientChart, type ClinicianChart } from "@/components/care/PatientChart";
import { CLINICIAN_CHART_KEYS } from "@/lib/chart-keys";
import { readFileSync } from "node:fs";
import path from "node:path";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

const chart: ClinicianChart = {
  patient: {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    mrn: "MRN-TEST-000001",
    legalName: "Patient A",
    dateOfBirth: "1990-01-15",
    phone: "+15555550100",
    email: "pt-a@example.test",
    address: { line1: "1 Test St", city: "Springfield", country: "US" },
    insuranceMemberIdLast4: "1234",
    status: "ACTIVE",
    version: 1,
  },
  appointments: [
    {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
      scheduledAt: "2026-01-20T15:00:00.000Z",
      status: "SCHEDULED",
      visitType: "FOLLOW_UP",
      clinicianId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
    },
  ],
  intakes: [
    {
      id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
      versionNo: 1,
      status: "SUBMITTED",
      supersedesId: null,
      submittedAt: "2026-01-18T12:00:00.000Z",
      clinical: {
        reasonForVisit: "Check-up",
        symptoms: ["fatigue"],
        medications: [],
        allergies: ["none recorded"],
        history: "synthetic history",
      },
    },
  ],
  documents: [
    {
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1",
      category: "LAB_RESULT",
      mimeType: "application/pdf",
      sizeBytes: 100,
      scanStatus: "CLEAN",
      sharedWithPatient: false,
      createdAt: "2026-01-10T00:00:00.000Z",
    },
  ],
  notes: [
    {
      id: "ffffffff-ffff-4fff-8fff-ffffffffffff1",
      authorId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      amendsId: null,
      body: "Synthetic follow-up note.",
      createdAt: "2026-01-11T00:00:00.000Z",
    },
  ],
  emergency: false,
};

describe("H23 clinician chart", () => {
  afterEach(() => {
    cleanup();
  });

  it("H23-T3 chart props contain only clinician DTO keys", () => {
    render(<PatientChart chart={chart} />);
    const el = screen.getByTestId("patient-chart");
    const keys = (el.getAttribute("data-chart-keys") ?? "").split(",").filter(Boolean).sort();
    expect(keys).toEqual([...CLINICIAN_CHART_KEYS].sort());
    expect(Object.keys(chart).sort()).toEqual([...CLINICIAN_CHART_KEYS].sort());
  });

  it("H23-T4 all PHI blocks have data-phi (blur coverage)", async () => {
    const user = userEvent.setup();
    render(<PatientChart chart={chart} />);

    expect(screen.getByTestId("chart-summary")).toHaveAttribute("data-phi");

    await user.click(screen.getByTestId("chart-tab-appointments"));
    expect(screen.getByTestId("chart-appointments")).toHaveAttribute("data-phi");

    await user.click(screen.getByTestId("chart-tab-intake"));
    expect(screen.getByTestId("chart-intake")).toHaveAttribute("data-phi");

    await user.click(screen.getByTestId("chart-tab-documents"));
    expect(screen.getByTestId("chart-documents")).toHaveAttribute("data-phi");

    await user.click(screen.getByTestId("chart-tab-notes"));
    expect(screen.getByTestId("chart-notes")).toHaveAttribute("data-phi");
  });

  it("H23-T1 companion: chart page uses getChartForViewer → notFound (no request-access leak)", () => {
    const file = path.join(
      process.cwd(),
      "src/app/(clinician)/care/patients/[id]/page.tsx",
    );
    const src = readFileSync(file, "utf8");
    expect(src).toMatch(/getChartForViewer/);
    expect(src).not.toMatch(/request access/i);
    expect(src).not.toMatch(/emergency access starts/i);
  });

  it("H23-T2 companion: care list scopes via listMyCarePatients / patientsForClinician", () => {
    const file = path.join(process.cwd(), "src/server/services/patients.service.ts");
    const src = readFileSync(file, "utf8");
    expect(src).toMatch(/listMyCarePatients/);
    expect(src).toMatch(/patientsForClinician/);
  });
});
