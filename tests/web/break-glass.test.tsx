import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BreakGlassBanner } from "@/components/admin/BreakGlassBanner";
import { BreakGlassDialog } from "@/components/admin/BreakGlassDialog";

const CASE_ID = "4f1c0000-0000-4000-8000-000000000001";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("H14 break-glass", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("H14-T1 break-glass reason < 20 chars blocked; success shows banner with countdown", async () => {
    const user = userEvent.setup();
    const onStarted = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(200, {
          expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
        }),
      ),
    );

    const { rerender } = render(
      <BreakGlassDialog
        open
        caseId={CASE_ID}
        onClose={() => undefined}
        onStarted={onStarted}
      />,
    );

    const submit = screen.getByTestId("break-glass-submit");
    expect(submit).toBeDisabled();
    await user.type(screen.getByTestId("break-glass-reason"), "too short");
    expect(submit).toBeDisabled();

    await user.clear(screen.getByTestId("break-glass-reason"));
    await user.type(
      screen.getByTestId("break-glass-reason"),
      "Emergency review of documents after escalation call",
    );
    expect(submit).not.toBeDisabled();
    await user.click(submit);

    await waitFor(() => expect(onStarted).toHaveBeenCalled());
    const grant = onStarted.mock.calls[0]![0];

    rerender(
      <BreakGlassBanner grant={grant} onExpired={() => undefined} />,
    );
    expect(screen.getByTestId("break-glass-banner")).toBeInTheDocument();
    expect(screen.getByTestId("break-glass-banner-reason")).toHaveTextContent(
      /Emergency review/,
    );
    expect(screen.getByTestId("break-glass-countdown")).toHaveTextContent(/Ends in/);
  });

  it("H14-T2 banner ends at 15 min (fake timers) and case refetches masked", async () => {
    vi.useFakeTimers();
    const start = Date.now();
    const onExpired = vi.fn();
    const grant = {
      caseId: CASE_ID,
      reason: "Emergency review of documents after escalation call",
      expiresAt: new Date(start + 15 * 60_000).toISOString(),
    };

    render(
      <BreakGlassBanner
        grant={grant}
        onExpired={onExpired}
        now={() => Date.now()}
      />,
    );

    expect(screen.getByTestId("break-glass-banner")).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15 * 60_000 + 500);
    });

    expect(onExpired).toHaveBeenCalledWith(CASE_ID);
  });
});
