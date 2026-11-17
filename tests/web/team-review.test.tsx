import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __setQueryClientForTests,
  createAppQueryClient,
} from "@/client/api";
import { ReviewCaseList } from "@/components/cases/ReviewCaseList";
import { TeamCaseDetailClient } from "@/components/cases/TeamCaseDetailClient";
import { CONFLICT_REFRESH_MESSAGE } from "@/components/cases/team-transitions";
import { mockTeamCase, mockTeamCaseNoReveal } from "@/mocks/fixtures";
import { NOT_FOUND_MESSAGE } from "@/components/errors/NotFoundView";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderWithQuery(ui: React.ReactElement) {
  const client = createAppQueryClient();
  __setQueryClientForTests(client);
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("H9 team review", () => {
  beforeEach(() => {
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H9-T1 list shows only cases returned by the API (no client-side role filtering logic)", async () => {
    const apiItems = [
      { ...mockTeamCase, id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1", fullName: "Assigned One" },
      { ...mockTeamCase, id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2", fullName: "Assigned Two" },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(200, { items: apiItems, page: 1, size: 20, total: 2 }),
      ),
    );

    renderWithQuery(<ReviewCaseList />);

    const list = await screen.findByTestId("review-case-list");
    expect(within(list).getByText("Assigned One")).toBeInTheDocument();
    expect(within(list).getByText("Assigned Two")).toBeInTheDocument();
    expect(within(list).queryByText("Unassigned Extra")).not.toBeInTheDocument();
    expect(screen.getByTestId("review-list-count")).toHaveTextContent("Showing 2 of 2 returned");
  });

  it("H9-T2 opening a non-assigned case (mock 404) shows NotFound (AC-04 UI)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(404, {
          error: { code: "NOT_FOUND", message: "Resource not found", requestId: "n1" },
        }),
      ),
    );

    render(<TeamCaseDetailClient caseId="00000000-0000-4000-8000-000000000099" />);

    expect(await screen.findByText(NOT_FOUND_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByTestId("team-case-summary")).not.toBeInTheDocument();
  });

  it("H9-T3 Approve without reason is blocked client-side; with reason posts transition", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/transitions") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { to: string; reason?: string };
        expect(body.to).toBe("APPROVED");
        expect(body.reason?.length).toBeGreaterThanOrEqual(10);
        return jsonResponse(200, { id: mockTeamCase.id, status: "APPROVED" });
      }
      return jsonResponse(200, mockTeamCase);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<TeamCaseDetailClient caseId={mockTeamCase.id} />);
    expect(await screen.findByTestId("team-transition-panel")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Approve" }));
    await user.click(screen.getByRole("button", { name: /Confirm approve/i }));

    expect(await screen.findByText(/at least 10 characters/i)).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some((c) => String(c[0]).includes("/transitions")),
    ).toBe(false);

    await user.type(
      screen.getByLabelText("Approval reason"),
      "Documents verified and identity matches.",
    );
    await user.click(screen.getByRole("button", { name: /Confirm approve/i }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some((c) => String(c[0]).includes("/transitions")),
      ).toBe(true);
    });
  });

  it("H9-T4 409 INVALID_TRANSITION shows \"This case has changed, please refresh\"", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/transitions") && init?.method === "POST") {
        return jsonResponse(409, {
          error: {
            code: "INVALID_TRANSITION",
            message: "Invalid transition",
            requestId: "c409",
          },
        });
      }
      return jsonResponse(200, mockTeamCase);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<TeamCaseDetailClient caseId={mockTeamCase.id} />);
    await screen.findByTestId("team-transition-panel");
    await user.click(screen.getByRole("button", { name: "Approve" }));
    await user.type(
      screen.getByLabelText("Approval reason"),
      "Documents verified and identity matches.",
    );
    await user.click(screen.getByRole("button", { name: /Confirm approve/i }));

    expect(await screen.findByText(CONFLICT_REFRESH_MESSAGE)).toBeInTheDocument();
  });

  it("H9-T5 Reveal button hidden when \"reveal\" not in allowedActions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(200, mockTeamCaseNoReveal)),
    );

    render(<TeamCaseDetailClient caseId={mockTeamCaseNoReveal.id} />);
    expect(await screen.findByTestId("team-case-summary")).toBeInTheDocument();
    expect(screen.queryByTestId("reveal-phone")).not.toBeInTheDocument();
    expect(screen.queryByTestId("reveal-nationalId")).not.toBeInTheDocument();
    expect(screen.queryByTestId("reveal-address")).not.toBeInTheDocument();
    expect(screen.getByTestId("masked-value-nationalId")).toHaveTextContent("•••• 4417");
  });

  it("H9-T6 note added appears in the panel; note text rendered as plain text", async () => {
    const user = userEvent.setup();
    let notes = [...(mockTeamCase.internalNotes ?? [])];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/notes") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { body: string };
        const note = {
          id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          body: body.body,
          createdAt: "2026-01-15T08:00:00.000Z",
        };
        notes = [...notes, note];
        return jsonResponse(201, { id: note.id });
      }
      return jsonResponse(200, { ...mockTeamCase, internalNotes: notes });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<TeamCaseDetailClient caseId={mockTeamCase.id} />);
    expect(await screen.findByText("Initial review started.")).toBeInTheDocument();

    const htmlNote = "<script>alert(1)</script>Follow up with applicant";
    await user.type(screen.getByLabelText("Add note"), htmlNote);
    await user.click(screen.getByRole("button", { name: "Add note" }));

    await waitFor(() => {
      expect(screen.getByText(htmlNote)).toBeInTheDocument();
    });
    // Plain text — no script element executed/parsed as HTML
    expect(document.querySelector("script")).toBeNull();
    const item = screen.getAllByTestId("note-item").at(-1)!;
    expect(item.innerHTML).not.toMatch(/<script>/i);
  });
});
