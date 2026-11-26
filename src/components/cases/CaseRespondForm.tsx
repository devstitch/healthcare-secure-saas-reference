"use client";

import { useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

type CaseRespondFormProps = {
  teamMessage: string;
  submitting?: boolean;
  onCancel: () => void;
  onSubmit: (input: { reason: string; file: File | null }) => Promise<void>;
};

const primaryBtn =
  "rounded-[4px] bg-[linear-gradient(90deg,#0c5ffc_0%,#0c5ffc_60%,#15b9fe_100%)] text-white shadow-[0_4px_12px_-2px_rgba(12,95,252,0.35)] hover:opacity-95";
const outlineBtn =
  "rounded-[4px] border-[var(--sf-blue)] text-[var(--sf-blue)] hover:bg-[var(--sf-surface)]";

export function CaseRespondForm({
  teamMessage,
  submitting,
  onCancel,
  onSubmit,
}: CaseRespondFormProps) {
  const [reason, setReason] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setHint(null);
    const trimmed = reason.trim();
    if (trimmed.length < 10 && !file) {
      setHint("Add a response (at least 10 characters) or attach a new document");
      return;
    }
    if (trimmed.length > 0 && trimmed.length < 10) {
      setHint("Response must be at least 10 characters");
      return;
    }
    await onSubmit({ reason: trimmed, file });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4"
      data-testid="case-respond-form"
      noValidate
    >
      <div className="space-y-1">
        <p className="text-sm font-semibold text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]">
          Message from SecureFlow team
        </p>
        <p className="text-sm text-[var(--sf-muted)]" data-testid="info-request-message">
          {teamMessage}
        </p>
      </div>

      {hint ? <Alert variant="destructive">{hint}</Alert> : null}

      <div className="space-y-2">
        <Label htmlFor="respond-reason">Your response</Label>
        <textarea
          id="respond-reason"
          name="reason"
          rows={4}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="flex min-h-[100px] w-full rounded-[4px] border border-[var(--sf-border)] bg-[var(--sf-surface)] px-3 py-2 text-sm text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="respond-file">Optional document</Label>
        <input
          ref={fileRef}
          id="respond-file"
          type="file"
          className="block w-full text-sm text-[var(--sf-muted)]"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <div className="flex gap-2">
        <Button type="submit" className={primaryBtn} disabled={submitting}>
          {submitting ? "Sending…" : "Send response"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className={outlineBtn}
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
