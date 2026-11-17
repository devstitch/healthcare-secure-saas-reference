"use client";

import { useEffect, useState } from "react";
import type { BreakGlassStarted } from "@/components/admin/BreakGlassDialog";

const TICK_MS = 250;

type BreakGlassBannerProps = {
  grant: BreakGlassStarted;
  onExpired: (caseId: string) => void;
  /** Injected for tests. */
  now?: () => number;
};

/**
 * Persistent red banner while break-glass is active.
 * Reason is plain text only (XSS-safe via React text nodes).
 */
export function BreakGlassBanner({ grant, onExpired, now }: BreakGlassBannerProps) {
  const getNow = now ?? Date.now;
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.ceil((Date.parse(grant.expiresAt) - getNow()) / 1000)),
  );

  useEffect(() => {
    setSecondsLeft(Math.max(0, Math.ceil((Date.parse(grant.expiresAt) - getNow()) / 1000)));
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((Date.parse(grant.expiresAt) - getNow()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) {
        window.clearInterval(id);
        onExpired(grant.caseId);
      }
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [grant.caseId, grant.expiresAt, getNow, onExpired]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;

  return (
    <div
      role="alert"
      className="rounded-md border border-destructive bg-destructive/15 px-4 py-3 text-sm text-destructive"
      data-testid="break-glass-banner"
    >
      <p className="font-semibold">Break-glass active</p>
      <p data-testid="break-glass-banner-reason">{grant.reason}</p>
      <p className="mt-1 font-mono" data-testid="break-glass-countdown" aria-live="polite">
        Ends in {minutes}:{String(seconds).padStart(2, "0")}
      </p>
    </div>
  );
}
