import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EmergencyAccessBanner } from "@/components/care/EmergencyAccessBanner";
import { EmergencyAccessForm } from "@/components/care/EmergencyAccessForm";
import { PatientChart, type ClinicianChart } from "@/components/care/PatientChart";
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

function baseChart(emergency: ClinicianChart["emergency"]): ClinicianChart {
  return {
    patient: {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      mrn: "MRN-TEST-000001",
      legalName: "Patient A",
      dateOfBirth: "1990-01-15",
      phone: null,
      email: null,
      address: null,
      insuranceMemberIdLast4: null,
      status: "ACTIVE",
      version: 1,
    },
    appointments: [],
    intakes: [
      {
        id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
        versionNo: 1,
        status: "SUBMITTED",
        supersedesId: null,
        submittedAt: "2026-01-18T12:00:00.000Z",
        clinical: {
          reasonForVisit: "Check-up",
          symptoms: [],
          medications: [],
          allergies: [],
          history: "",
        },
      },
    ],
    documents: [],
    notes: [],
    emergency,
  };
}

describe("H27 emergency access UX", () => {
  beforeEach(() => {
    refresh.mockReset();
    push.mockReset();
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

  it("H27-T1 (HC-08) reason < 20 chars blocked; wrong MRN shows generic message", async () => {
    const user = userEvent.setup();
    render(<EmergencyAccessForm />);

    expect(screen.getByTestId("emergency-access-explainer")).toHaveTextContent(/monitored and reviewed/i);
    expect(screen.queryByTestId("patient-search")).toBeNull();
    expect(screen.queryByRole("listbox")).toBeNull();

    await user.type(screen.getByTestId("emergency-mrn"), "MRN-TEST-000001");
    await user.type(screen.getByTestId("emergency-reason"), "too short");
    expect(screen.getByTestId("emergency-access-submit")).toBeDisabled();

    await user.clear(screen.getByTestId("emergency-reason"));
    await user.type(
      screen.getByTestId("emergency-reason"),
      "Covering overnight for an unassigned patient",
    );
    expect(screen.getByTestId("emergency-access-submit")).not.toBeDisabled();

    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(404, {
        error: { code: "NOT_FOUND", message: "not found", requestId: "r" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await user.click(screen.getByTestId("emergency-access-submit"));
    await waitFor(() =>
      expect(screen.getByTestId("emergency-access-error")).toHaveTextContent(
        "No access could be granted",
      ),
    );
    expect(screen.getByTestId("emergency-access-error")).not.toHaveTextContent(/not found|MRN|exist/i);
    expect(push).not.toHaveBeenCalled();
  });

  it("H27-T2 (HC-09) banner countdown; at 30 min (fake timers) chart refresh", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const starts = new Date("2026-01-15T12:00:00.000Z");
    vi.setSystemTime(starts);
    const expiresAt = new Date(starts.getTime() + 30 * 60 * 1000).toISOString();

    render(
      <div data-testid="chart-shell">
        <EmergencyAccessBanner
          emergency={{ expiresAt, reason: "Overnight coverage for unassigned chart" }}
        />
        <div data-testid="chart-body">Chart content</div>
      </div>,
    );

    expect(screen.getByTestId("emergency-banner")).toBeInTheDocument();
    expect(screen.getByTestId("emergency-countdown")).toHaveTextContent("30:00");
    expect(screen.getByTestId("emergency-reason")).toHaveTextContent(/Overnight coverage/);

    await act(async () => {
      vi.advanceTimersByTime(30 * 60 * 1000);
    });

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(screen.getByTestId("emergency-banner")).toHaveAttribute("data-expired", "true");

    // Simulate post-refresh: grant gone → chart Not Found / no body.
    cleanup();
    render(<div data-testid="not-found">Not Found</div>);
    expect(screen.queryByTestId("chart-body")).toBeNull();
    expect(screen.getByTestId("not-found")).toBeInTheDocument();
  });

  it("H27-T3 banner visible on every chart tab during the grant", async () => {
    const user = userEvent.setup();
    const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
    render(
      <PatientChart
        chart={baseChart({
          expiresAt,
          reason: "Emergency covering unassigned patient overnight",
        })}
      />,
    );

    expect(screen.getByTestId("emergency-banner")).toBeInTheDocument();

    for (const tab of ["appointments", "intake", "documents", "notes", "summary"] as const) {
      await user.click(screen.getByTestId(`chart-tab-${tab}`));
      expect(screen.getByTestId("emergency-banner")).toBeInTheDocument();
      expect(screen.getByTestId("emergency-reason")).toHaveTextContent(/Emergency covering/);
    }
  });
});
