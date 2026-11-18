"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IDLE_EXPIRE_MS, IDLE_WARN_MS } from "@/client/session";
import { AuthTransitionOverlay } from "@/components/auth/AuthTransitionOverlay";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";

type IdleSessionWatcherProps = {
  onStaySignedIn: () => Promise<void>;
  onSignOut: () => void | Promise<void>;
  onExpire: () => void;
  /** Override timers for tests (works with vitest fake timers). */
  warnMs?: number;
  expireMs?: number;
};

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

export function IdleSessionWatcher({
  onStaySignedIn,
  onSignOut,
  onExpire,
  warnMs = IDLE_WARN_MS,
  expireMs = IDLE_EXPIRE_MS,
}: IdleSessionWatcherProps) {
  const [warningOpen, setWarningOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const warnTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const expireTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const expiredRef = useRef(false);
  const warningOpenRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  const clearTimers = useCallback(() => {
    if (warnTimer.current) clearTimeout(warnTimer.current);
    if (expireTimer.current) clearTimeout(expireTimer.current);
    warnTimer.current = null;
    expireTimer.current = null;
  }, []);

  const armTimers = useCallback(() => {
    if (expiredRef.current) return;
    clearTimers();
    warningOpenRef.current = false;
    setWarningOpen(false);
    warnTimer.current = setTimeout(() => {
      warningOpenRef.current = true;
      setWarningOpen(true);
    }, warnMs);
    expireTimer.current = setTimeout(() => {
      expiredRef.current = true;
      clearTimers();
      warningOpenRef.current = false;
      setWarningOpen(false);
      onExpireRef.current();
    }, expireMs);
  }, [clearTimers, expireMs, warnMs]);

  useEffect(() => {
    armTimers();
    const onActivity = () => {
      if (expiredRef.current || warningOpenRef.current) return;
      armTimers();
    };
    for (const evt of ACTIVITY_EVENTS) {
      window.addEventListener(evt, onActivity, { passive: true });
    }
    return () => {
      clearTimers();
      for (const evt of ACTIVITY_EVENTS) {
        window.removeEventListener(evt, onActivity);
      }
    };
  }, [armTimers, clearTimers]);

  async function staySignedIn() {
    setBusy(true);
    try {
      await onStaySignedIn();
      expiredRef.current = false;
      armTimers();
    } finally {
      setBusy(false);
    }
  }

  async function signOutNow() {
    setSigningOut(true);
    try {
      await onSignOut();
    } catch {
      setSigningOut(false);
    }
  }

  return (
    <>
      <AuthTransitionOverlay open={signingOut} variant="signout" />
      <Dialog open={warningOpen && !signingOut} title="Still there?" onClose={() => undefined}>
        <p className="mb-4 text-sm text-muted-foreground">
          Your session will expire soon due to inactivity.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={busy || signingOut} onClick={() => void staySignedIn()}>
            Stay signed in
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy || signingOut}
            onClick={() => void signOutNow()}
          >
            Sign out
          </Button>
        </div>
      </Dialog>
    </>
  );
}
