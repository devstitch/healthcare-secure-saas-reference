import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PatientChart, type ClinicianChart } from "@/components/care/PatientChart";
import { __setQueryClientForTests, createAppQueryClient } from "@/client/api";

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

const intakeId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
const summaryId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9";

function chart(): ClinicianChart {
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
        id: intakeId,
        versionNo: 1,
        status: "SUBMITTED",
        supersedesId: null,
        submittedAt: "2026-01-18T12:00:00.000Z",
        clinical: {
          reasonForVisit: "Check-up",
          symptoms: ["fatigue"],
          medications: [],
          allergies: [],
          history: "",
        },
      },
    ],
    documents: [],
    notes: [],
    emergency: false,
  };
}

describe("H26 AI intake summary UX", () => {
  beforeEach(() => {
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H26-T1 (HC-17) button hidden when flag off; 503 handled gracefully", async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <PatientChart chart={chart()} allowedActions={[]} actorDisplayName="Dr Test" />,
    );
    await user.click(screen.getByTestId("chart-tab-intake"));
    expect(screen.queryByTestId("ai-summarise")).toBeNull();

    rerender(
      <PatientChart
        chart={chart()}
        allowedActions={["ai:summarise"]}
        actorDisplayName="Dr Test"
      />,
    );
    expect(screen.getByTestId("ai-summarise")).toBeInTheDocument();

    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(503, {
        error: { code: "VENDOR_DISABLED", message: "vendor off", requestId: "r" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await user.click(screen.getByTestId("ai-summarise"));
    await user.click(screen.getByTestId("ai-summary-proceed"));
    await waitFor(() =>
      expect(screen.getByTestId("ai-summary-error")).toHaveTextContent("AI summary is not available"),
    );
    expect(screen.getByTestId("ai-summary-error")).not.toHaveTextContent(/VENDOR|BAA|vendor off/i);
  });

  it("H26-T2 (HC-19) summary containing HTML/script renders as text; no dialog fires", async () => {
    const user = userEvent.setup();
    const xss = '<img src=x onerror=alert(1)><script>alert(1)</script>';
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => undefined);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(201, {
          id: summaryId,
          status: "DRAFT",
          summary: `${xss} synthetic draft`,
        }),
      ),
    );

    const { container } = render(
      <PatientChart
        chart={chart()}
        allowedActions={["ai:summarise"]}
        actorDisplayName="Dr Test"
      />,
    );
    await user.click(screen.getByTestId("chart-tab-intake"));
    await user.click(screen.getByTestId("ai-summarise"));
    await user.click(screen.getByTestId("ai-summary-proceed"));

    await waitFor(() => expect(screen.getByTestId("ai-summary-text")).toBeInTheDocument());
    expect(screen.getByTestId("ai-summary-text")).toHaveTextContent(/<script>alert\(1\)<\/script>/);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector('img[src="x"]')).toBeNull();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("H26-T3 accept/reject call the decision endpoint and update the UI", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/ai-summary") && !url.includes("decision")) {
        return jsonResponse(201, {
          id: summaryId,
          status: "DRAFT",
          summary: "Synthetic clinical draft summary.",
        });
      }
      if (url.includes("/decision")) {
        const body = JSON.parse(String(init?.body)) as { decision: string };
        return jsonResponse(200, {
          id: summaryId,
          status: body.decision === "accept" ? "ACCEPTED" : "REJECTED",
        });
      }
      return jsonResponse(404, { error: { code: "NOT_FOUND", message: "x", requestId: "r" } });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <PatientChart
        chart={chart()}
        allowedActions={["ai:summarise"]}
        actorDisplayName="Dr Test"
      />,
    );
    await user.click(screen.getByTestId("chart-tab-intake"));
    await user.click(screen.getByTestId("ai-summarise"));
    await user.click(screen.getByTestId("ai-summary-proceed"));
    await waitFor(() => expect(screen.getByTestId("ai-summary-draft")).toBeInTheDocument());

    await user.click(screen.getByTestId("ai-summary-accept"));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          (c) =>
            String(c[0]).includes(`/api/ai-summaries/${summaryId}/decision`) &&
            String((c[1] as RequestInit)?.body).includes('"accept"'),
        ),
      ).toBe(true),
    );
    await waitFor(() => expect(screen.getByTestId("ai-summary-accepted")).toBeInTheDocument());
    expect(screen.getByTestId("ai-summary-accepted-by")).toHaveTextContent("Accepted by Dr Test");
    expect(screen.queryByTestId("ai-summary-draft")).toBeNull();

    cleanup();
    render(
      <PatientChart
        chart={chart()}
        allowedActions={["ai:summarise"]}
        actorDisplayName="Dr Test"
      />,
    );
    await user.click(screen.getByTestId("chart-tab-intake"));
    await user.click(screen.getByTestId("ai-summarise"));
    await user.click(screen.getByTestId("ai-summary-proceed"));
    await waitFor(() => expect(screen.getByTestId("ai-summary-draft")).toBeInTheDocument());
    await user.click(screen.getByTestId("ai-summary-reject"));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          (c) =>
            String(c[0]).includes(`/api/ai-summaries/${summaryId}/decision`) &&
            String((c[1] as RequestInit)?.body).includes('"reject"'),
        ),
      ).toBe(true),
    );
    await waitFor(() => expect(screen.queryByTestId("ai-summary-draft")).toBeNull());
    expect(screen.queryByTestId("ai-summary-accepted")).toBeNull();
    expect(screen.getByTestId("ai-summarise")).toBeInTheDocument();
  });

  it("H26-T4 label AI-generated always visible with the summary", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/ai-summary") && !url.includes("decision")) {
          return jsonResponse(201, {
            id: summaryId,
            status: "DRAFT",
            summary: "Plain draft text.",
          });
        }
        if (url.includes("/decision")) {
          return jsonResponse(200, { id: summaryId, status: "ACCEPTED" });
        }
        return jsonResponse(404, { error: { code: "NOT_FOUND", message: "x", requestId: "r" } });
      }),
    );

    render(
      <PatientChart
        chart={chart()}
        allowedActions={["ai:summarise"]}
        actorDisplayName="Dr Test"
      />,
    );
    await user.click(screen.getByTestId("chart-tab-intake"));
    await user.click(screen.getByTestId("ai-summarise"));
    await user.click(screen.getByTestId("ai-summary-proceed"));
    await waitFor(() => expect(screen.getByTestId("ai-summary-draft")).toBeInTheDocument());
    expect(screen.getByTestId("ai-generated-label")).toHaveTextContent(/AI-generated/i);

    await user.click(screen.getByTestId("ai-summary-accept"));
    await waitFor(() => expect(screen.getByTestId("ai-summary-accepted")).toBeInTheDocument());
    expect(screen.getByTestId("ai-generated-label")).toHaveTextContent(/AI-generated/i);
  });
});
