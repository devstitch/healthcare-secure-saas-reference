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
      className="space-y-4 rounded-lg border border-border p-4"
      data-testid="case-respond-form"
      noValidate
    >
      <div className="space-y-1">
        <p className="text-sm font-medium">Message from SecureFlow team</p>
        <p className="text-sm text-muted-foreground" data-testid="info-request-message">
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
          className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="respond-file">Optional document</Label>
        <input
          ref={fileRef}
          id="respond-file"
          type="file"
          className="block w-full text-sm"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={submitting}>
          {submitting ? "Sending…" : "Send response"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
