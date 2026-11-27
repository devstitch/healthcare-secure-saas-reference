"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PRIVACY_BLUR_MS } from "@/client/session";

const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"] as const;

type PrivacyBlurWatcherProps = {
  /** Override for tests (fake timers). */
  blurMs?: number;
  enabled?: boolean;
};

/**
 * Staff screens: after 2 min idle, blur [data-phi] and show resume hint.
 * Does not log out (H17-T6 / HC-24).
 */
export function PrivacyBlurWatcher({
  blurMs = PRIVACY_BLUR_MS,
  enabled = true,
}: PrivacyBlurWatcherProps) {
  const [blurred, setBlurred] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const arm = useCallback(() => {
    clearTimer();
    setBlurred(false);
    document.body.classList.remove("sf-privacy-blur");
    timer.current = setTimeout(() => {
      setBlurred(true);
      document.body.classList.add("sf-privacy-blur");
    }, blurMs);
  }, [blurMs, clearTimer]);

  useEffect(() => {
    if (!enabled) {
      clearTimer();
      setBlurred(false);
      document.body.classList.remove("sf-privacy-blur");
      return;
    }
    arm();
    const onActivity = () => arm();
    for (const evt of ACTIVITY_EVENTS) {
      window.addEventListener(evt, onActivity, { passive: true });
    }
    return () => {
      clearTimer();
      document.body.classList.remove("sf-privacy-blur");
      for (const evt of ACTIVITY_EVENTS) {
        window.removeEventListener(evt, onActivity);
      }
    };
  }, [arm, clearTimer, enabled]);

  if (!enabled || !blurred) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[rgba(12,20,48,0.35)] backdrop-blur-[1px]"
      role="status"
      data-testid="privacy-blur-overlay"
      onPointerDown={() => arm()}
      onKeyDown={() => arm()}
    >
      <p className="rounded-lg bg-white px-4 py-3 text-sm font-medium text-[var(--sf-ink)] shadow-lg">
        Move the mouse to continue
      </p>
    </div>
  );
}
