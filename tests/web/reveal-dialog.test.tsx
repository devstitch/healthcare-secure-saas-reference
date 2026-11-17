import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __setQueryClientForTests,
  createAppQueryClient,
} from "@/client/api";
import { CaseDetailClient } from "@/components/cases/CaseDetailClient";
import { RevealDialog } from "@/components/cases/RevealDialog";
import {
  REVEAL_GENERIC_ERROR,
  REVEAL_LIMIT_MESSAGE,
  REVEAL_VISIBLE_SECONDS,
} from "@/components/cases/reveal-format";
import { mockCustomerCase, mockTeamCase } from "@/mocks/fixtures";

const CASE_ID = mockTeamCase.id;
const SECRET = "AB-1234-4417";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderReveal(ui: React.ReactElement) {
  const client = createAppQueryClient();
  __setQueryClientForTests(client);
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("H10 reveal dialog", () => {
  beforeEach(() => {
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H10-T1 submit disabled until reason has ≥ 10 characters", async () => {
    const user = userEvent.setup();
    renderReveal(
      <RevealDialog
        open
        onClose={() => undefined}
        caseId={CASE_ID}
        field="nationalId"
        fieldLabel="National ID"
      />,
    );

    const submit = screen.getByRole("button", { name: "Reveal" });
    expect(submit).toBeDisabled();

    await user.type(screen.getByTestId("reveal-reason"), "short");
    expect(submit).toBeDisabled();

    await user.type(screen.getByTestId("reveal-reason"), " enough!!");
    expect(screen.getByTestId("reveal-reason")).toHaveValue("short enough!!");
    expect(submit).not.toBeDisabled();
  });

  it("H10-T2 success shows value, countdown runs, value removed from DOM after 30 s (fake timers)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(200, { field: "nationalId", value: SECRET })),
    );

    renderReveal(
      <RevealDialog
        open
        onClose={() => undefined}
        caseId={CASE_ID}
        field="nationalId"
        fieldLabel="National ID"
      />,
    );

    await user.type(
      screen.getByTestId("reveal-reason"),
      "Need to verify identity document match",
    );
    await user.click(screen.getByRole("button", { name: "Reveal" }));

    expect(await screen.findByTestId("revealed-value")).toHaveTextContent(SECRET);
    expect(screen.getByTestId("reveal-countdown")).toHaveTextContent(
      `Hides in ${REVEAL_VISIBLE_SECONDS}s`,
    );

    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });

    await waitFor(() => {
      expect(screen.queryByTestId("revealed-value")).not.toBeInTheDocument();
    });
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument();
  });

  it("H10-T3 \"Hide now\" removes the value immediately", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(200, { field: "nationalId", value: SECRET })),
    );

    renderReveal(
      <RevealDialog
        open
        onClose={() => undefined}
        caseId={CASE_ID}
        field="nationalId"
        fieldLabel="National ID"
      />,
    );

    await user.type(
      screen.getByTestId("reveal-reason"),
      "Need to verify identity document match",
    );
    await user.click(screen.getByRole("button", { name: "Reveal" }));
    expect(await screen.findByTestId("revealed-value")).toHaveTextContent(SECRET);

    await user.click(screen.getByTestId("hide-now"));
    expect(screen.queryByTestId("revealed-value")).not.toBeInTheDocument();
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument();
  });

  it("H10-T4 value never written to storage, title, or console (spies)", async () => {
    const user = userEvent.setup();
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const consoleInfo = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const consoleDebug = vi.spyOn(console, "debug").mockImplementation(() => undefined);
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const titleBefore = document.title;

    const setItemLocal = vi.spyOn(Storage.prototype, "setItem");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(200, { field: "nationalId", value: SECRET })),
    );

    renderReveal(
      <RevealDialog
        open
        onClose={() => undefined}
        caseId={CASE_ID}
        field="nationalId"
        fieldLabel="National ID"
      />,
    );

    await user.type(
      screen.getByTestId("reveal-reason"),
      "Need to verify identity document match",
    );
    await user.click(screen.getByRole("button", { name: "Reveal" }));
    expect(await screen.findByTestId("revealed-value")).toHaveTextContent(SECRET);

    expect(document.title).toBe(titleBefore);
    expect(document.title).not.toContain(SECRET);

    for (const spy of [consoleSpy, consoleInfo, consoleDebug, consoleWarn, consoleError]) {
      for (const call of spy.mock.calls) {
        expect(JSON.stringify(call)).not.toContain(SECRET);
      }
    }

    // No storage writes containing the revealed value (and ideally no writes at all).
    expect(setItemLocal).not.toHaveBeenCalled();
    for (const call of setItemLocal.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(SECRET);
    }
  });

  it("H10-T5 429 shows limit message; 404 shows generic message", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async () =>
      jsonResponse(429, {
        error: { code: "RATE_LIMITED", message: "Too many", requestId: "r1" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { unmount } = renderReveal(
      <RevealDialog
        open
        onClose={() => undefined}
        caseId={CASE_ID}
        field="nationalId"
        fieldLabel="National ID"
      />,
    );

    await user.type(
      screen.getByTestId("reveal-reason"),
      "Need to verify identity document match",
    );
    await user.click(screen.getByRole("button", { name: "Reveal" }));
    expect(await screen.findByText(REVEAL_LIMIT_MESSAGE)).toBeInTheDocument();
    unmount();

    fetchMock.mockImplementation(async () =>
      jsonResponse(404, {
        error: { code: "NOT_FOUND", message: "missing", requestId: "n1" },
      }),
    );
    renderReveal(
      <RevealDialog
        open
        onClose={() => undefined}
        caseId={CASE_ID}
        field="nationalId"
        fieldLabel="National ID"
      />,
    );
    await user.type(
      screen.getByTestId("reveal-reason"),
      "Need to verify identity document match",
    );
    await user.click(screen.getByRole("button", { name: "Reveal" }));
    expect(await screen.findByText(REVEAL_GENERIC_ERROR)).toBeInTheDocument();
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument();
  });

  it("H10-T6 customer case page has no reveal control", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(200, {
          ...mockCustomerCase,
          // Even if API wrongly includes reveal, customer UI must not show it.
          allowedActions: ["update", "upload", "submit", "reveal"],
        }),
      ),
    );

    render(<CaseDetailClient caseId={mockCustomerCase.id} />);
    expect(await screen.findByTestId("case-summary")).toBeInTheDocument();
    expect(screen.queryByTestId("reveal-nationalId")).not.toBeInTheDocument();
    expect(screen.queryByTestId("reveal-phone")).not.toBeInTheDocument();
    expect(screen.queryByTestId("reveal-address")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reveal" })).not.toBeInTheDocument();
  });
});
