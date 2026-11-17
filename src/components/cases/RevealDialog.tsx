"use client";

import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, revealMutationOptions } from "@/client/api";
import {
  formatRevealValue,
  REVEAL_AUDIT_NOTICE,
  REVEAL_GENERIC_ERROR,
  REVEAL_LIMIT_MESSAGE,
  REVEAL_VISIBLE_SECONDS,
} from "@/components/cases/reveal-format";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/label";

export type RevealField = "nationalId" | "address" | "phone";

type RevealDialogProps = {
  open: boolean;
  onClose: () => void;
  caseId: string;
  field: RevealField;
  fieldLabel: string;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
};

export function RevealDialog({
  open,
  onClose,
  caseId,
  field,
  fieldLabel,
  returnFocusRef,
}: RevealDialogProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(REVEAL_VISIBLE_SECONDS);
  const [copiedHint, setCopiedHint] = useState<string | null>(null);
  const revealedRef = useRef<string | null>(null);
  const mutation = useMutation(revealMutationOptions());

  const clearRevealed = useCallback(() => {
    revealedRef.current = null;
    setRevealed(null);
    setSecondsLeft(REVEAL_VISIBLE_SECONDS);
    setCopiedHint(null);
  }, []);

  const handleClose = useCallback(() => {
    clearRevealed();
    setReason("");
    setError(null);
    onClose();
  }, [clearRevealed, onClose]);

  // Countdown while value is visible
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

  // Reset when dialog closes from outside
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

    try {
      const result = await mutation.mutateAsync({
        caseId,
        input: { field, reason: trimmed },
      });
      const text = formatRevealValue(result.value);
      revealedRef.current = text;
      setRevealed(text);
      setReason("");
    } catch (err: unknown) {
      clearRevealed();
      if (err instanceof ApiError && err.status === 429) {
        setError(REVEAL_LIMIT_MESSAGE);
        return;
      }
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
        setError(REVEAL_GENERIC_ERROR);
        return;
      }
      setError(REVEAL_GENERIC_ERROR);
    }
  }

  async function onCopy() {
    if (!revealed) return;
    try {
      await navigator.clipboard.writeText(revealed);
      setCopiedHint("Copied — clear your clipboard when finished");
      window.setTimeout(() => setCopiedHint(null), 4000);
    } catch {
      setCopiedHint("Could not copy");
      window.setTimeout(() => setCopiedHint(null), 4000);
    }
  }

  const canSubmit = reason.trim().length >= 10 && reason.trim().length <= 300;

  return (
    <Dialog open={open} title={`Reveal ${fieldLabel}`} onClose={handleClose} returnFocusRef={returnFocusRef}>
      <div className="space-y-3" data-testid="reveal-dialog">
        <p className="text-sm text-muted-foreground">{REVEAL_AUDIT_NOTICE}</p>

        {error ? <Alert variant="destructive">{error}</Alert> : null}

        {revealed ? (
          <div className="space-y-3" data-testid="reveal-result">
            <div
              className="rounded-md border border-border bg-muted/40 px-3 py-2 font-mono text-sm"
              data-testid="revealed-value"
            >
              {revealed}
            </div>
            <p className="text-sm text-muted-foreground" data-testid="reveal-countdown" aria-live="polite">
              Hides in {secondsLeft}s
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => void onCopy()}>
                Copy
              </Button>
              <Button type="button" size="sm" onClick={clearRevealed} data-testid="hide-now">
                Hide now
              </Button>
            </div>
            {copiedHint ? (
              <p className="text-xs text-muted-foreground" data-testid="copy-hint">
                {copiedHint}
              </p>
            ) : null}
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3" noValidate data-testid="reveal-form">
            <div className="space-y-2">
              <Label htmlFor="reveal-reason">Reason (required)</Label>
              <textarea
                id="reveal-reason"
                name="reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={300}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-testid="reveal-reason"
              />
              <p className="text-xs text-muted-foreground">{reason.trim().length}/300</p>
            </div>
            <Button type="submit" size="sm" disabled={!canSubmit || mutation.isPending}>
              {mutation.isPending ? "Revealing…" : "Reveal"}
            </Button>
          </form>
        )}
      </div>
    </Dialog>
  );
}
