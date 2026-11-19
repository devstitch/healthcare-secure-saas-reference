"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type RefObject } from "react";
import { sfOutlineBtn, sfPrimaryBtn, sfTextarea } from "@/components/cases/case-form-styles";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const REASON_MIN = 10;
const REASON_MAX = 500;

type ReopenCaseDialogProps = {
  open: boolean;
  caseId: string;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
  returnFocusRef?: RefObject<HTMLElement | null>;
};

/**
 * Admin reopen CLOSED → IN_REVIEW — reason required (≥10 chars), audited (F-28).
 */
export function ReopenCaseDialog({
  open,
  caseId,
  onClose,
  onConfirm,
  returnFocusRef,
}: ReopenCaseDialogProps) {
  const titleId = useId();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const trimmed = reason.trim();
  const canSubmit = trimmed.length >= REASON_MIN && trimmed.length <= REASON_MAX && !submitting;

  useEffect(() => {
    if (!open) return;
    setReason("");
    setError(null);
    setSubmitting(false);
    const t = window.setTimeout(() => textareaRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open, caseId]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) return;
    returnFocusRef?.current?.focus();
  }, [open, returnFocusRef]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(trimmed);
      onClose();
    } catch {
      setError("Something went wrong");
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-lg sm:p-6"
        data-testid="reopen-dialog"
      >
        <h2
          id={titleId}
          className="text-lg font-semibold tracking-tight text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]"
        >
          Reopen case
        </h2>
        <p className="mt-1 text-sm text-[var(--sf-muted)]">
          CLOSED → IN_REVIEW. Provide a justification (at least {REASON_MIN} characters).
        </p>
        <form onSubmit={onSubmit} className="mt-4 space-y-3" noValidate>
          {error ? <Alert variant="destructive">{error}</Alert> : null}
          <div className="space-y-2">
            <Label htmlFor="reopen-reason" className="text-sm font-normal text-[var(--sf-ink)]">
              Reason
            </Label>
            <textarea
              ref={textareaRef}
              id="reopen-reason"
              name="reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={sfTextarea}
              data-testid="reopen-reason"
              maxLength={REASON_MAX}
              aria-invalid={trimmed.length > 0 && trimmed.length < REASON_MIN ? true : undefined}
            />
            <p className="text-xs text-[var(--sf-muted)]" aria-live="polite">
              {trimmed.length}/{REASON_MAX}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button type="button" variant="outline" className={sfOutlineBtn} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              className={cn(sfPrimaryBtn)}
              disabled={!canSubmit}
              data-testid="reopen-submit"
            >
              {submitting ? "Reopening…" : "Reopen"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
