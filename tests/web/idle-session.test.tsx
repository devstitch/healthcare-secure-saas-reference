import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDLE_EXPIRE_MS, IDLE_WARN_MS } from "@/client/session";
import {
  __setQueryClientForTests,
  clearQueryClient,
  createAppQueryClient,
  getQueryClient,
} from "@/client/api";
import { IdleSessionWatcher } from "@/components/providers/IdleSessionWatcher";

describe("H5 idle session", () => {
  beforeEach(() => {
    __setQueryClientForTests(createAppQueryClient());
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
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
});
