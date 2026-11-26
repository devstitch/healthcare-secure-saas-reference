"use client";

import { useState, type FormEvent } from "react";
import { sfPrimaryBtn, sfTextarea } from "@/components/cases/case-form-styles";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export type TeamNote = {
  id: string;
  body: string;
  createdAt: string;
};

type TeamNotesPanelProps = {
  notes: TeamNote[];
  submitting?: boolean;
  onAdd: (body: string) => Promise<void>;
};

/** Internal notes — always plain text (no HTML). */
export function TeamNotesPanel({ notes, submitting, onAdd }: TeamNotesPanelProps) {
  const [body, setBody] = useState("");
  const [hint, setHint] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setHint(null);
    const trimmed = body.trim();
    if (trimmed.length < 1) {
      setHint("Enter a note");
      return;
    }
    if (trimmed.length > 2000) {
      setHint("Note is too long");
      return;
    }
    await onAdd(trimmed);
    setBody("");
  }

  return (
    <section aria-labelledby="notes-heading" className="space-y-4" data-testid="notes-panel">
      <h2
        id="notes-heading"
        className="text-lg font-semibold tracking-tight text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]"
      >
        Internal notes
      </h2>

      <ul className="space-y-3" data-testid="notes-list">
        {notes.length === 0 ? (
          <li className="text-sm text-[var(--sf-muted)]">No notes yet.</li>
        ) : (
          notes.map((note) => (
            <li
              key={note.id}
              className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)]/60 px-3 py-2.5 text-sm"
              data-testid="note-item"
            >
              <time className="text-xs text-[var(--sf-muted)]" dateTime={note.createdAt}>
                {formatNoteDate(note.createdAt)}
              </time>
              <p className="mt-1 whitespace-pre-wrap break-words text-[var(--sf-ink)]">{note.body}</p>
            </li>
          ))
        )}
      </ul>

      <form onSubmit={onSubmit} className="space-y-2" noValidate>
        {hint ? <Alert variant="destructive">{hint}</Alert> : null}
        <Label htmlFor="note-body" className="text-sm font-normal text-[var(--sf-ink)]">
          Add note
        </Label>
        <textarea
          id="note-body"
          name="body"
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={sfTextarea}
          placeholder="Internal note for the review team…"
        />
        <Button type="submit" size="sm" className={sfPrimaryBtn} disabled={submitting}>
          {submitting ? "Saving…" : "Add note"}
        </Button>
      </form>
    </section>
  );
}

function formatNoteDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
