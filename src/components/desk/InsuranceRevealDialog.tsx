"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import { revealInsurance } from "@/client/api/healthcare";
import {
  REVEAL_AUDIT_NOTICE,
  REVEAL_GENERIC_ERROR,
  REVEAL_LIMIT_MESSAGE,
  REVEAL_VISIBLE_SECONDS,
} from "@/lib/reveal-format";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/label";

type Props = {
  open: boolean;
  onClose: () => void;
  patientId: string;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
};

/** Insurance member ID reveal — reason ≥ 10 chars; value cleared after 30 s (H21-T3). */
export function InsuranceRevealDialog({ open, onClose, patientId, returnFocusRef }: Props) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(REVEAL_VISIBLE_SECONDS);
  const [pending, setPending] = useState(false);
  const revealedRef = useRef<string | null>(null);

  const clearRevealed = useCallback(() => {
    revealedRef.current = null;
    setRevealed(null);
    setSecondsLeft(REVEAL_VISIBLE_SECONDS);
  }, []);

  const handleClose = useCallback(() => {
    clearRevealed();
    setReason("");
    setError(null);
    onClose();
  }, [clearRevealed, onClose]);

  useEffect(() => {
    if (!revealed) return;
    setSecondsLeft(REVEAL_VISIBLE_SECONDS);
    const started = Date.now();
    const id = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      const left = Math.max(0, REVEAL_VISIBLE_SECONDS - elapsed);
      setSecondsLeft(left);
      if (left <= 0) {
        clearRevealed();
        window.clearInterval(id);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [revealed, clearRevealed]);

  useEffect(() => {
    if (!open) {
      clearRevealed();
      setReason("");
      setError(null);
    }
  }, [open, clearRevealed]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const trimmed = reason.trim();
    if (trimmed.length < 10 || trimmed.length > 300) return;

    setPending(true);
    try {
      const result = await revealInsurance(patientId, { reason: trimmed });
      revealedRef.current = result.insuranceMemberId;
      setRevealed(result.insuranceMemberId);
      setReason("");
    } catch (err: unknown) {
      clearRevealed();
      if (err instanceof ApiError && err.status === 429) {
        setError(REVEAL_LIMIT_MESSAGE);
      } else {
        setError(REVEAL_GENERIC_ERROR);
      }
    } finally {
      setPending(false);
    }
  }

  const canSubmit = reason.trim().length >= 10 && reason.trim().length <= 300;

  return (
    <Dialog
      open={open}
      title="Reveal insurance member ID"
      onClose={handleClose}
      returnFocusRef={returnFocusRef}
    >
      <div className="space-y-3" data-testid="insurance-reveal-dialog">
        <p className="text-sm text-[var(--sf-muted)]">{REVEAL_AUDIT_NOTICE}</p>

        {error ? (
          <Alert variant="destructive" data-testid="reveal-error">
            {error}
          </Alert>
        ) : null}

        {revealed ? (
          <div className="space-y-3" data-testid="reveal-result">
            <div
              className="rounded-md border border-[var(--sf-border)] bg-[var(--sf-border)]/20 px-3 py-2 font-mono text-sm"
              data-testid="revealed-value"
            >
              {revealed}
            </div>
            <p
              className="text-sm text-[var(--sf-muted)]"
              data-testid="reveal-countdown"
              aria-live="polite"
            >
              Hides in {secondsLeft}s
            </p>
            <Button type="button" size="sm" onClick={clearRevealed} data-testid="hide-now">
              Hide now
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3" noValidate data-testid="reveal-form">
            <div className="space-y-2">
              <Label htmlFor="insurance-reveal-reason">Reason (required, ≥ 10 characters)</Label>
              <textarea
                id="insurance-reveal-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={300}
                className="min-h-[80px] w-full rounded-md border border-[var(--sf-border)] bg-white px-3 py-2 text-sm"
                data-testid="reveal-reason"
              />
              <p className="text-xs text-[var(--sf-muted)]">{reason.trim().length}/300</p>
            </div>
            <Button type="submit" size="sm" disabled={!canSubmit || pending} data-testid="reveal-submit">
              {pending ? "Revealing…" : "Reveal"}
            </Button>
          </form>
        )}
      </div>
    </Dialog>
  );
}
