import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  IDLE_EXPIRE_MS,
  IDLE_WARN_MS,
  PRIVACY_BLUR_MS,
  STAFF_IDLE_EXPIRE_MS,
  STAFF_IDLE_WARN_MS,
  idleTimersFromSeconds,
} from "@/client/session";
import {
  __setQueryClientForTests,
  clearQueryClient,
  createAppQueryClient,
  getQueryClient,
} from "@/client/api";
import { IdleSessionWatcher } from "@/components/providers/IdleSessionWatcher";
import { PrivacyBlurWatcher } from "@/components/providers/PrivacyBlurWatcher";

describe("H5 / H17 idle session", () => {
  beforeEach(() => {
    __setQueryClientForTests(createAppQueryClient());
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    document.body.classList.remove("sf-privacy-blur");
    vi.useRealTimers();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it('H5-T3 idle warning appears at 28 min (fake timers); "Stay signed in" calls /me', async () => {
    const onStaySignedIn = vi.fn(async () => undefined);
    const onExpire = vi.fn();
    const onSignOut = vi.fn();

    render(
      <IdleSessionWatcher
        onStaySignedIn={onStaySignedIn}
        onExpire={onExpire}
        onSignOut={onSignOut}
      />,
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(IDLE_WARN_MS);
    });

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Still there?" })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Stay signed in" }));
    });

    expect(onStaySignedIn).toHaveBeenCalledTimes(1);
    expect(onExpire).not.toHaveBeenCalled();
  });

  it("H5-T4 at 30 min, cache cleared and redirect with expired message (AC-15 UI side)", async () => {
    getQueryClient().setQueryData(["cases"], [{ id: "c1" }]);
    const redirect = vi.fn();
    const onExpire = vi.fn(() => {
      clearQueryClient();
      redirect("/login?expired=1");
    });

    render(
      <IdleSessionWatcher
        onStaySignedIn={async () => undefined}
        onExpire={onExpire}
        onSignOut={async () => undefined}
      />,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(IDLE_EXPIRE_MS);
    });

    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(getQueryClient().getQueryCache().getAll()).toHaveLength(0);
    expect(redirect).toHaveBeenCalledWith("/login?expired=1");
  });

  it("H17-T5 (HC-24) staff warning at 13 min and logout at 15; patient at 28/30", async () => {
    expect(idleTimersFromSeconds(15 * 60)).toEqual({
      warnMs: STAFF_IDLE_WARN_MS,
      expireMs: STAFF_IDLE_EXPIRE_MS,
    });
    expect(idleTimersFromSeconds(30 * 60)).toEqual({
      warnMs: IDLE_WARN_MS,
      expireMs: IDLE_EXPIRE_MS,
    });

    const onExpireStaff = vi.fn();
    const { unmount } = render(
      <IdleSessionWatcher
        warnMs={STAFF_IDLE_WARN_MS}
        expireMs={STAFF_IDLE_EXPIRE_MS}
        onStaySignedIn={async () => undefined}
        onExpire={onExpireStaff}
        onSignOut={async () => undefined}
      />,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(STAFF_IDLE_WARN_MS);
    });
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(STAFF_IDLE_EXPIRE_MS - STAFF_IDLE_WARN_MS);
    });
    expect(onExpireStaff).toHaveBeenCalledTimes(1);
    unmount();

    const onExpirePatient = vi.fn();
    render(
      <IdleSessionWatcher
        warnMs={IDLE_WARN_MS}
        expireMs={IDLE_EXPIRE_MS}
        onStaySignedIn={async () => undefined}
        onExpire={onExpirePatient}
        onSignOut={async () => undefined}
      />,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(IDLE_WARN_MS);
    });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(IDLE_EXPIRE_MS - IDLE_WARN_MS);
    });
    expect(onExpirePatient).toHaveBeenCalledTimes(1);
  });

  it("H17-T6 (HC-24) privacy blur after 2 min idle; un-blurs on input", async () => {
    render(
      <div>
        <span data-phi data-testid="phi-field">
          PHI-CANARY-NAME
        </span>
        <PrivacyBlurWatcher blurMs={PRIVACY_BLUR_MS} enabled />
      </div>,
    );

    expect(screen.queryByTestId("privacy-blur-overlay")).not.toBeInTheDocument();
    expect(document.body.classList.contains("sf-privacy-blur")).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(PRIVACY_BLUR_MS);
    });

    expect(screen.getByTestId("privacy-blur-overlay")).toBeInTheDocument();
    expect(screen.getByText("Move the mouse to continue")).toBeInTheDocument();
    expect(document.body.classList.contains("sf-privacy-blur")).toBe(true);

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId("privacy-blur-overlay"));
    });

    expect(screen.queryByTestId("privacy-blur-overlay")).not.toBeInTheDocument();
    expect(document.body.classList.contains("sf-privacy-blur")).toBe(false);
  });
});
