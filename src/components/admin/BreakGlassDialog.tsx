"use client";

import { ShieldAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ApiError, startBreakGlass } from "@/client/api";
import { sfOutlineBtn, sfPrimaryBtn, sfTextarea } from "@/components/cases/case-form-styles";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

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
      size="lg"
    >
      <form
        onSubmit={onSubmit}
        className="space-y-4"
        noValidate
        data-testid="break-glass-dialog"
      >
        <div className="flex items-start gap-2 rounded-xl border border-[#c45c26]/25 bg-[#fff7f0]/90 px-3 py-2.5 text-sm text-[#8a3d14]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p data-testid="break-glass-warning">{WARNING}</p>
        </div>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <div className="space-y-2">
          <Label
            htmlFor="break-glass-reason"
            className="text-sm font-normal text-[var(--sf-ink)]"
          >
            Reason (required, 20–500 characters)
          </Label>
          <textarea
            id="break-glass-reason"
            name="reason"
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            className={cn(sfTextarea, "bg-white/90")}
            data-testid="break-glass-reason"
            placeholder="Describe the emergency justification…"
          />
          <p className="text-xs text-[var(--sf-muted)]">{trimmed.length}/500</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            disabled={!canSubmit || submitting}
            className={cn(sfPrimaryBtn, "h-10 px-4 text-sm")}
            data-testid="break-glass-submit"
          >
            {submitting ? "Starting…" : "Start break-glass"}
          </Button>
          <Button type="button" variant="outline" className={sfOutlineBtn} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
