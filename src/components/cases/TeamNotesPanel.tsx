"use client";

import { useState, type FormEvent } from "react";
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
    <section aria-labelledby="notes-heading" className="space-y-3" data-testid="notes-panel">
      <h2 id="notes-heading" className="text-lg font-semibold">
        Internal notes
      </h2>

      <ul className="space-y-3" data-testid="notes-list">
        {notes.length === 0 ? (
          <li className="text-sm text-muted-foreground">No notes yet.</li>
        ) : (
          notes.map((note) => (
            <li
              key={note.id}
              className="rounded-md border border-border px-3 py-2 text-sm"
              data-testid="note-item"
            >
              <time className="text-xs text-muted-foreground" dateTime={note.createdAt}>
                {formatNoteDate(note.createdAt)}
              </time>
              <p className="mt-1 whitespace-pre-wrap break-words">{note.body}</p>
            </li>
          ))
        )}
      </ul>

      <form onSubmit={onSubmit} className="space-y-2" noValidate>
        {hint ? <Alert variant="destructive">{hint}</Alert> : null}
        <Label htmlFor="note-body">Add note</Label>
        <textarea
          id="note-body"
          name="body"
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button type="submit" size="sm" disabled={submitting}>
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
