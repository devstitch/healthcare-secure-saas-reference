"use client";

import { useState, type FormEvent } from "react";
import { ApiError, startBreakGlass } from "@/client/api";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/label";

export type BreakGlassStarted = {
  caseId: string;
  reason: string;
  expiresAt: string;
};

type BreakGlassDialogProps = {
  open: boolean;
  caseId: string;
  onClose: () => void;
  onStarted: (grant: BreakGlassStarted) => void;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
};

const WARNING =
  "Break-glass is audited, flagged, and time-limited (15 minutes). Use only for genuine emergencies.";

export function BreakGlassDialog({
  open,
  caseId,
  onClose,
  onStarted,
  returnFocusRef,
}: BreakGlassDialogProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const trimmed = reason.trim();
  const canSubmit = trimmed.length >= 20 && trimmed.length <= 500;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!canSubmit) {
      setError("Reason must be 20–500 characters");
      return;
    }
    setSubmitting(true);
    try {
      const result = await startBreakGlass({ caseId, reason: trimmed });
      onStarted({ caseId, reason: trimmed, expiresAt: result.expiresAt });
      setReason("");
      onClose();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 409) {
        setError("Break-glass is already active for this case");
      } else {
        setError("Something went wrong");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      title="Start break-glass access"
      onClose={onClose}
      returnFocusRef={returnFocusRef}
    >
      <form
        onSubmit={onSubmit}
        className="space-y-3"
        noValidate
        data-testid="break-glass-dialog"
      >
        <Alert variant="destructive" data-testid="break-glass-warning">
          {WARNING}
        </Alert>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <div className="space-y-2">
          <Label htmlFor="break-glass-reason">Reason (required, 20–500 characters)</Label>
          <textarea
            id="break-glass-reason"
            name="reason"
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            data-testid="break-glass-reason"
          />
          <p className="text-xs text-muted-foreground">{trimmed.length}/500</p>
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={!canSubmit || submitting} data-testid="break-glass-submit">
            {submitting ? "Starting…" : "Start break-glass"}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
