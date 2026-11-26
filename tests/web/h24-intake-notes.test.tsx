import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PatientChart, type ClinicianChart } from "@/components/care/PatientChart";
import { __setQueryClientForTests, createAppQueryClient } from "@/client/api";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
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

const v1Clinical = {
  reasonForVisit: "Check-up",
  symptoms: ["fatigue"],
  medications: [] as Array<{ name: string; dose: string; frequency: string }>,
  allergies: ["none recorded"],
  history: "synthetic history",
};

const v2Clinical = {
  reasonForVisit: "Follow-up for fatigue",
  symptoms: ["fatigue", "headache"],
  medications: [] as Array<{ name: string; dose: string; frequency: string }>,
  allergies: ["none recorded"],
  history: "synthetic history updated",
};

const originalNoteId = "ffffffff-ffff-4fff-8fff-ffffffffffff1";
const amendNoteId = "ffffffff-ffff-4fff-8fff-ffffffffffff2";

function baseChart(overrides: Partial<ClinicianChart> = {}): ClinicianChart {
  return {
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
    appointments: [],
    intakes: [
      {
        id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd2",
        versionNo: 2,
        status: "SUBMITTED",
        supersedesId: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
        submittedAt: "2026-01-19T12:00:00.000Z",
        clinical: v2Clinical,
      },
      {
        id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
        versionNo: 1,
        status: "REVIEWED",
        supersedesId: null,
        submittedAt: "2026-01-18T12:00:00.000Z",
        clinical: v1Clinical,
      },
    ],
    documents: [],
    notes: [
      {
        id: amendNoteId,
        authorId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
        amendsId: originalNoteId,
        body: "Corrected: synthetic follow-up note.",
        createdAt: "2026-01-12T00:00:00.000Z",
      },
      {
        id: originalNoteId,
        authorId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
        amendsId: null,
        body: "Synthetic follow-up note.",
        createdAt: "2026-01-11T00:00:00.000Z",
      },
    ],
    emergency: false,
    ...overrides,
  };
}

describe("H24 intake review/amend + clinical notes", () => {
  beforeEach(() => {
    refresh.mockReset();
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H24-T1 (HC-15) no in-place edit of submitted intake; amend requires reason ≥10", async () => {
    const user = userEvent.setup();
    const chart = baseChart({
      intakes: [
        {
          id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
          versionNo: 1,
          status: "SUBMITTED",
          supersedesId: null,
          submittedAt: "2026-01-18T12:00:00.000Z",
          clinical: v1Clinical,
        },
      ],
    });

    render(<PatientChart chart={chart} />);
    await user.click(screen.getByTestId("chart-tab-intake"));

    const readonly = screen.getByTestId("intake-clinical-readonly");
    expect(readonly.querySelector("textarea")).toBeNull();
    expect(readonly.querySelector("input")).toBeNull();
    expect(readonly.querySelector("[contenteditable]")).toBeNull();

    expect(screen.getByTestId("intake-mark-reviewed")).toBeInTheDocument();
    await user.click(screen.getByTestId("intake-amend-open"));

    const form = screen.getByTestId("intake-amend-form");
    expect(form).toHaveTextContent(/Creates a new version/i);
    const submit = screen.getByTestId("amend-submit");
    expect(submit).toBeDisabled();

    await user.type(screen.getByTestId("amend-reason"), "short");
    expect(submit).toBeDisabled();

    await user.clear(screen.getByTestId("amend-reason"));
    await user.type(screen.getByTestId("amend-reason"), "Corrected allergy list");
    expect(submit).not.toBeDisabled();

    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd2",
        versionNo: 2,
        supersedesId: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
        contentHash: "abc",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await user.click(submit);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/intakes/dddddddd-dddd-4ddd-8ddd-ddddddddddd1/amend");
    expect(init.method).toBe("POST");
    const body = JSON.parse(String(init.body)) as { reason: string };
    expect(body.reason.length).toBeGreaterThanOrEqual(10);
  });

  it("H24-T2 version history and diff render for v1 → v2", async () => {
    const user = userEvent.setup();
    render(<PatientChart chart={baseChart()} />);
    await user.click(screen.getByTestId("chart-tab-intake"));

    const history = screen.getByTestId("intake-version-history");
    const rows = within(history).getAllByTestId("intake-version-row");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveAttribute("data-version", "2");
    expect(rows[1]).toHaveAttribute("data-version", "1");

    await user.click(screen.getByTestId("intake-toggle-diff"));
    const diff = screen.getByTestId("intake-diff");
    expect(diff).toHaveTextContent(/Diff version 1 → 2/);

    const reasonDiff = screen.getByTestId("diff-field-reasonForVisit");
    expect(reasonDiff).toHaveAttribute("data-changed", "true");
    expect(reasonDiff).toHaveTextContent("Check-up");
    expect(reasonDiff).toHaveTextContent("Follow-up for fatigue");

    const symptomsDiff = screen.getByTestId("diff-field-symptoms");
    expect(symptomsDiff).toHaveAttribute("data-changed", "true");
    expect(symptomsDiff).toHaveTextContent("headache");

    const allergiesDiff = screen.getByTestId("diff-field-allergies");
    expect(allergiesDiff).toHaveAttribute("data-changed", "false");
  });

  it("H24-T3 notes have no edit/delete; amendment shows Amended + link to original", async () => {
    const user = userEvent.setup();
    render(<PatientChart chart={baseChart()} />);
    await user.click(screen.getByTestId("chart-tab-notes"));

    const panel = screen.getByTestId("chart-notes-panel");
    expect(within(panel).queryByRole("button", { name: /^edit$/i })).toBeNull();
    expect(within(panel).queryByRole("button", { name: /^delete$/i })).toBeNull();
    expect(panel.querySelector("[data-testid='note-edit']")).toBeNull();
    expect(panel.querySelector("[data-testid='note-delete']")).toBeNull();

    const amended = screen
      .getAllByTestId("note-row")
      .find((el) => el.getAttribute("data-note-id") === amendNoteId);
    expect(amended).toBeTruthy();
    expect(within(amended!).getByTestId("note-amended-label")).toHaveTextContent("Amended");
    const link = within(amended!).getByTestId("note-original-link");
    expect(link).toHaveAttribute("href", `#note-${originalNoteId}`);
  });

  it("H24-T4 HTML in a note or intake renders as text", async () => {
    const user = userEvent.setup();
    const xss = '<img src=x onerror=alert(1)><script>alert(1)</script>';
    const chart = baseChart({
      intakes: [
        {
          id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
          versionNo: 1,
          status: "SUBMITTED",
          supersedesId: null,
          submittedAt: "2026-01-18T12:00:00.000Z",
          clinical: {
            ...v1Clinical,
            reasonForVisit: `${xss} check-up`,
            history: xss,
          },
        },
      ],
      notes: [
        {
          id: originalNoteId,
          authorId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
          amendsId: null,
          body: `${xss} note body`,
          createdAt: "2026-01-11T00:00:00.000Z",
        },
      ],
    });

    const { container } = render(<PatientChart chart={chart} />);

    await user.click(screen.getByTestId("chart-tab-intake"));
    expect(screen.getByTestId("intake-clinical-readonly")).toHaveTextContent(/<script>alert\(1\)<\/script>/);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector('img[src="x"]')).toBeNull();

    await user.click(screen.getByTestId("chart-tab-notes"));
    expect(screen.getByTestId("note-body-text")).toHaveTextContent(/<script>alert\(1\)<\/script>/);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector('img[src="x"]')).toBeNull();
  });
});
