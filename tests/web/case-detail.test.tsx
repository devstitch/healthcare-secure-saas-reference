import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CaseDetailClient } from "@/components/cases/CaseDetailClient";
import { customerActionsFromAllowed } from "@/components/cases/customer-actions";
import {
  mockCustomerCase,
  mockCustomerCaseInfoRequested,
} from "@/mocks/fixtures";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("H8 case detail", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("H8-T1 actions shown match allowedActions exactly (table of 4 scenarios)", () => {
    const table: { allowed: string[]; expect: string[] }[] = [
      { allowed: ["update", "upload", "submit"], expect: ["edit", "upload", "submit"] },
      { allowed: ["upload", "transition:IN_REVIEW"], expect: ["upload", "respond"] },
      { allowed: [], expect: [] },
      {
        allowed: ["reveal", "download", "transition:APPROVED"],
        expect: [],
      },
    ];
    for (const row of table) {
      expect(customerActionsFromAllowed(row.allowed)).toEqual(row.expect);
    }

    // Render one scenario and assert DOM buttons.
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(200, {
          ...mockCustomerCase,
          allowedActions: ["update", "upload", "submit"],
        }),
      ),
    );
    render(<CaseDetailClient caseId={mockCustomerCase.id} />);
    return waitFor(() => {
      const bar = screen.getByTestId("case-actions-bar");
      expect(within(bar).getByRole("link", { name: "Edit" })).toBeInTheDocument();
      expect(within(bar).getByRole("button", { name: "Upload" })).toBeInTheDocument();
      expect(within(bar).getByRole("button", { name: "Submit" })).toBeInTheDocument();
      expect(within(bar).queryByRole("button", { name: "Respond" })).not.toBeInTheDocument();
    });
  });

  it("H8-T2 Submit with zero documents → 409 message shown, status unchanged", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/transitions") && init?.method === "POST") {
        return jsonResponse(409, {
          error: {
            code: "INVALID_TRANSITION",
            message: "At least one document required",
            requestId: "t409",
          },
        });
      }
      return jsonResponse(200, {
        ...mockCustomerCase,
        documents: [],
        allowedActions: ["update", "upload", "submit"],
        status: "DRAFT",
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<CaseDetailClient caseId={mockCustomerCase.id} />);
    expect(await screen.findAllByText("DRAFT")).not.toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Submit" }));
    await user.click(screen.getByRole("button", { name: "Confirm submit" }));

    expect(
      await screen.findByText(/cannot be submitted yet/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText("DRAFT").length).toBeGreaterThan(0);
    expect(screen.queryByText("SUBMITTED")).not.toBeInTheDocument();
  });

  it("H8-T3 respond flow posts the transition and refreshes the timeline", async () => {
    const user = userEvent.setup();
    let current = { ...mockCustomerCaseInfoRequested };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/transitions") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { to: string; reason?: string };
        expect(body.to).toBe("IN_REVIEW");
        expect(body.reason).toMatch(/clearer/i);
        current = {
          ...current,
          status: "IN_REVIEW",
          allowedActions: [],
          infoRequestMessage: undefined,
          statusHistory: [
            ...(current.statusHistory ?? []),
            { status: "IN_REVIEW", at: "2026-01-14T12:00:00.000Z" },
          ],
        };
        return jsonResponse(200, { id: current.id, status: "IN_REVIEW" });
      }
      return jsonResponse(200, current);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<CaseDetailClient caseId={current.id} />);
    expect(await screen.findByTestId("info-request-message")).toHaveTextContent(
      /clearer ID scan/i,
    );

    await user.click(screen.getByRole("button", { name: "Respond" }));
    await user.type(
      screen.getByLabelText("Your response"),
      "Here is a clearer scan attached in the portal.",
    );
    await user.click(screen.getByRole("button", { name: "Send response" }));

    await waitFor(() => {
      const timeline = screen.getByTestId("status-timeline");
      expect(within(timeline).getAllByText("IN REVIEW").length).toBeGreaterThan(0);
    });
    expect(fetchMock.mock.calls.some((c) => String(c[0]).includes("/transitions"))).toBe(
      true,
    );
  });

  it("H8-T4 internal notes never render in customer view even if present in a malformed mock", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(200, mockCustomerCaseInfoRequested)),
    );

    render(<CaseDetailClient caseId={mockCustomerCaseInfoRequested.id} />);
    expect(await screen.findByTestId("case-summary")).toBeInTheDocument();
    expect(
      screen.queryByText(/INTERNAL: applicant looks risky/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/do not show to customer/i)).not.toBeInTheDocument();
    expect(screen.queryByText("note-secret")).not.toBeInTheDocument();
  });
});
