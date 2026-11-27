"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { amendClinicalNote, createClinicalNote } from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export type ChartNote = {
  id: string;
  authorId: string;
  amendsId: string | null;
  body: string;
  createdAt: string;
};

type Props = {
  patientId: string;
  notes: ChartNote[];
};

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(d);
}

/**
 * Append-only clinical notes (H24). No edit/delete — only create and amend.
 * Bodies render as plain text (React escapes HTML).
 */
export function ChartNotesPanel({ patientId, notes }: Props) {
  const router = useRouter();
  const sorted = useMemo(
    () => [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [notes],
  );

  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [amendTarget, setAmendTarget] = useState<ChartNote | null>(null);
  const [amendBody, setAmendBody] = useState("");
  const [amendReason, setAmendReason] = useState("");

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    setError(null);
    try {
      await createClinicalNote(patientId, { body: text });
      setBody("");
      router.refresh();
    } catch {
      setError("Could not add note.");
    } finally {
      setBusy(false);
    }
  }

  async function onAmend(e: FormEvent) {
    e.preventDefault();
    if (!amendTarget) return;
    const reason = amendReason.trim();
    const text = amendBody.trim();
    if (reason.length < 10) {
      setError("Amend reason must be at least 10 characters.");
      return;
    }
    if (!text) {
      setError("Amendment body is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await amendClinicalNote(amendTarget.id, { reason, body: text });
      setAmendTarget(null);
      setAmendBody("");
      setAmendReason("");
      router.refresh();
    } catch {
      setError("Could not create amendment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4" data-testid="chart-notes-panel">
      {error ? (
        <Alert variant="destructive" data-testid="notes-panel-error">
          {error}
        </Alert>
      ) : null}

      <form onSubmit={onCreate} className="space-y-2" data-testid="note-create-form">
        <Label htmlFor="note-body">Add note</Label>
        <textarea
          id="note-body"
          data-testid="note-body"
          className="min-h-[88px] w-full rounded-md border border-[var(--sf-border)] px-3 py-2 text-sm"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={5000}
        />
        <Button type="submit" size="sm" disabled={busy || !body.trim()} data-testid="note-create-submit">
          {busy && !amendTarget ? "Saving…" : "Add note"}
        </Button>
      </form>

      {amendTarget ? (
        <form
          onSubmit={onAmend}
          className="space-y-2 rounded-lg border border-[var(--sf-border)] p-3"
          data-testid="note-amend-form"
        >
          <h3 className="text-sm font-semibold">Amend note</h3>
          <p className="text-xs text-[var(--sf-muted)]">
            Creates a linked amendment. The original note is not changed.
          </p>
          <div className="space-y-1">
            <Label htmlFor="note-amend-reason">Reason (≥ 10 characters)</Label>
            <textarea
              id="note-amend-reason"
              data-testid="note-amend-reason"
              className="min-h-[64px] w-full rounded-md border border-[var(--sf-border)] px-3 py-2 text-sm"
              value={amendReason}
              onChange={(e) => setAmendReason(e.target.value)}
              maxLength={500}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="note-amend-body">Amendment text</Label>
            <textarea
              id="note-amend-body"
              data-testid="note-amend-body"
              className="min-h-[88px] w-full rounded-md border border-[var(--sf-border)] px-3 py-2 text-sm"
              value={amendBody}
              onChange={(e) => setAmendBody(e.target.value)}
              maxLength={5000}
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={busy || amendReason.trim().length < 10 || !amendBody.trim()}
              data-testid="note-amend-submit"
            >
              Save amendment
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setAmendTarget(null)}
              data-testid="note-amend-cancel"
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      <ul className="space-y-3 text-sm" data-testid="notes-list">
        {sorted.length === 0 ? (
          <li className="text-[var(--sf-muted)]">No notes yet.</li>
        ) : (
          sorted.map((n) => (
            <li
              key={n.id}
              id={`note-${n.id}`}
              className="border-b border-[var(--sf-border)] pb-3 last:border-0"
              data-testid="note-row"
              data-note-id={n.id}
              data-amends={n.amendsId ?? ""}
            >
              <p className="text-xs text-[var(--sf-muted)]">
                {formatWhen(n.createdAt)}
                {n.amendsId ? (
                  <>
                    {" · "}
                    <span data-testid="note-amended-label">Amended</span>
                    {" · "}
                    <a
                      href={`#note-${n.amendsId}`}
                      className="text-[var(--sf-blue)] hover:underline"
                      data-testid="note-original-link"
                    >
                      Original
                    </a>
                  </>
                ) : null}
              </p>
              {/* Plain text only — never dangerouslySetInnerHTML (H24-T4). */}
              <p className="mt-1 whitespace-pre-wrap text-[var(--sf-ink)]" data-testid="note-body-text">
                {n.body}
              </p>
              {!n.amendsId ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  data-testid="note-amend-open"
                  onClick={() => {
                    setAmendTarget(n);
                    setAmendBody(n.body);
                    setAmendReason("");
                    setError(null);
                  }}
                >
                  Amend
                </Button>
              ) : null}
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
