"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import { amendIntake, reviewIntake } from "@/client/api/healthcare";
import { ChartAiSummaryPanel } from "@/components/care/ChartAiSummaryPanel";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { coerceClinicalPayload } from "@/lib/clinical-payload";
import { diffClinical } from "@/lib/clinical-diff";
import type { ClinicalPayloadInput } from "@/shared/schemas";

export type ChartIntakeVersion = {
  id: string;
  versionNo: number;
  status: string;
  supersedesId: string | null;
  submittedAt: string | null;
  clinical: unknown;
};

type Props = {
  intakes: ChartIntakeVersion[];
  allowedActions?: string[];
  actorDisplayName?: string;
};

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(d);
}

function ClinicalReadOnly({ clinical }: { clinical: ClinicalPayloadInput }) {
  return (
    <dl className="grid gap-2 text-sm" data-testid="intake-clinical-readonly">
      <div>
        <dt className="text-[var(--sf-muted)]">Reason</dt>
        <dd className="whitespace-pre-wrap font-medium">{clinical.reasonForVisit}</dd>
      </div>
      <div>
        <dt className="text-[var(--sf-muted)]">Symptoms</dt>
        <dd className="whitespace-pre-wrap font-medium">
          {clinical.symptoms.length ? clinical.symptoms.join(", ") : "None"}
        </dd>
      </div>
      <div>
        <dt className="text-[var(--sf-muted)]">Medications</dt>
        <dd className="whitespace-pre-wrap font-medium">
          {clinical.medications.length
            ? clinical.medications.map((m) => `${m.name} (${m.dose}, ${m.frequency})`).join("; ")
            : "None"}
        </dd>
      </div>
      <div>
        <dt className="text-[var(--sf-muted)]">Allergies</dt>
        <dd className="whitespace-pre-wrap font-medium">
          {clinical.allergies.length ? clinical.allergies.join(", ") : "None"}
        </dd>
      </div>
      <div>
        <dt className="text-[var(--sf-muted)]">History</dt>
        <dd className="whitespace-pre-wrap font-medium">{clinical.history || "None"}</dd>
      </div>
    </dl>
  );
}

/**
 * Intake review / amend / version history + diff (H24) + AI summary (H26).
 * Submitted clinical content is never edited in place — amend creates a new version.
 */
export function ChartIntakePanel({ intakes, allowedActions = [], actorDisplayName = "" }: Props) {
  const router = useRouter();
  // A patient can have several intakes (one per appointment), each starting at version 1, so
  // version number alone is not an order: break ties by submission time, newest first.
  const sorted = useMemo(
    () =>
      [...intakes].sort(
        (a, b) =>
          b.versionNo - a.versionNo || (b.submittedAt ?? "").localeCompare(a.submittedAt ?? ""),
      ),
    [intakes],
  );
  const latest = sorted[0] ?? null;
  // Diff only against the version this one amends — never an unrelated intake.
  const previous = latest?.supersedesId
    ? (sorted.find((i) => i.id === latest.supersedesId) ?? null)
    : null;

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [amendOpen, setAmendOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [draft, setDraft] = useState<ClinicalPayloadInput | null>(null);
  const [symptomDraft, setSymptomDraft] = useState("");
  const [allergyDraft, setAllergyDraft] = useState("");
  const [showDiff, setShowDiff] = useState(false);

  const clinical = latest ? coerceClinicalPayload(latest.clinical) : null;
  const diffs = latest && previous ? diffClinical(previous.clinical, latest.clinical) : [];

  function openAmend() {
    if (!latest || !clinical) return;
    setDraft({ ...clinical, medications: clinical.medications.map((m) => ({ ...m })) });
    setReason("");
    setAmendOpen(true);
    setError(null);
  }

  async function onReview() {
    if (!latest || latest.status !== "SUBMITTED") return;
    setBusy(true);
    setError(null);
    try {
      await reviewIntake(latest.id);
      router.refresh();
    } catch {
      setError("Could not mark intake reviewed.");
    } finally {
      setBusy(false);
    }
  }

  async function onAmendSubmit(e: FormEvent) {
    e.preventDefault();
    if (!latest || !draft) return;
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 10) {
      setError("Amend reason must be at least 10 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await amendIntake(latest.id, { reason: trimmedReason, clinical: draft });
      setAmendOpen(false);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") {
        setError("Check the clinical fields and reason, then try again.");
      } else {
        setError("Could not create amended version.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!latest || !clinical) {
    return <p className="text-sm text-[var(--sf-muted)]">No intake on file.</p>;
  }

  return (
    <div className="space-y-4" data-testid="chart-intake-panel">
      {error ? (
        <Alert variant="destructive" data-testid="intake-panel-error">
          {error}
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--sf-muted)]" data-testid="intake-latest-meta">
          Version {latest.versionNo} · {latest.status.replaceAll("_", " ")}
          {latest.submittedAt ? ` · Submitted ${formatWhen(latest.submittedAt)}` : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          {latest.status === "SUBMITTED" ? (
            <Button
              type="button"
              size="sm"
              data-testid="intake-mark-reviewed"
              disabled={busy}
              onClick={() => void onReview()}
            >
              Mark reviewed
            </Button>
          ) : null}
          {latest.status === "SUBMITTED" || latest.status === "REVIEWED" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="intake-amend-open"
              disabled={busy || amendOpen}
              onClick={openAmend}
            >
              Amend
            </Button>
          ) : null}
          {previous ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="intake-toggle-diff"
              onClick={() => setShowDiff((v) => !v)}
            >
              {showDiff
                ? "Hide diff"
                : "Show diff v" + previous.versionNo + "→v" + latest.versionNo}
            </Button>
          ) : null}
        </div>
      </div>

      {/* No in-place editors for submitted clinical — read-only display only (HC-15). */}
      {!amendOpen ? <ClinicalReadOnly clinical={clinical} /> : null}

      {showDiff && previous ? (
        <div
          className="space-y-2 rounded-lg border border-[var(--sf-border)] p-3"
          data-testid="intake-diff"
        >
          <h3 className="text-sm font-semibold">
            Diff version {previous.versionNo} → {latest.versionNo}
          </h3>
          <ul className="space-y-2 text-sm">
            {diffs.map((d) => (
              <li
                key={d.field}
                data-testid={`diff-field-${d.field}`}
                data-changed={d.changed ? "true" : "false"}
                className={d.changed ? "rounded-md bg-amber-50 p-2" : "p-2"}
              >
                <p className="font-medium text-[var(--sf-ink)]">{d.label}</p>
                <p className="whitespace-pre-wrap text-[var(--sf-muted)]">Before: {d.before}</p>
                <p className="whitespace-pre-wrap text-[var(--sf-ink)]">After: {d.after}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {amendOpen && draft ? (
        <form
          onSubmit={onAmendSubmit}
          className="space-y-3 rounded-lg border border-[var(--sf-border)] p-3"
          data-testid="intake-amend-form"
        >
          <h3 className="text-sm font-semibold">Amend intake (new version)</h3>
          <p className="text-xs text-[var(--sf-muted)]">
            Creates a new version. The previous version stays unchanged.
          </p>
          <div className="space-y-1">
            <Label htmlFor="amend-reason">Reason (≥ 10 characters)</Label>
            <textarea
              id="amend-reason"
              data-testid="amend-reason"
              className="min-h-[72px] w-full rounded-md border border-[var(--sf-border)] px-3 py-2 text-sm"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="amend-reason-visit">Reason for visit</Label>
            <textarea
              id="amend-reason-visit"
              data-testid="amend-reason-visit"
              className="min-h-[72px] w-full rounded-md border border-[var(--sf-border)] px-3 py-2 text-sm"
              value={draft.reasonForVisit}
              onChange={(e) => setDraft({ ...draft, reasonForVisit: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label>Symptoms</Label>
            <ul className="text-sm" data-testid="amend-symptoms">
              {draft.symptoms.map((s, i) => (
                <li key={`${s}-${i}`} className="flex justify-between gap-2">
                  <span className="whitespace-pre-wrap">{s}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        symptoms: draft.symptoms.filter((_, idx) => idx !== i),
                      })
                    }
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Input
                value={symptomDraft}
                onChange={(e) => setSymptomDraft(e.target.value)}
                data-testid="amend-symptom-draft"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const v = symptomDraft.trim();
                  if (!v) return;
                  setDraft({ ...draft, symptoms: [...draft.symptoms, v].slice(0, 50) });
                  setSymptomDraft("");
                }}
              >
                Add
              </Button>
            </div>
          </div>
          <div className="space-y-1">
            <Label>Allergies</Label>
            <ul className="text-sm">
              {draft.allergies.map((s, i) => (
                <li key={`${s}-${i}`} className="flex justify-between gap-2">
                  <span className="whitespace-pre-wrap">{s}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        allergies: draft.allergies.filter((_, idx) => idx !== i),
                      })
                    }
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Input
                value={allergyDraft}
                onChange={(e) => setAllergyDraft(e.target.value)}
                data-testid="amend-allergy-draft"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const v = allergyDraft.trim();
                  if (!v) return;
                  setDraft({ ...draft, allergies: [...draft.allergies, v].slice(0, 50) });
                  setAllergyDraft("");
                }}
              >
                Add
              </Button>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="amend-history">History</Label>
            <textarea
              id="amend-history"
              data-testid="amend-history"
              className="min-h-[72px] w-full rounded-md border border-[var(--sf-border)] px-3 py-2 text-sm"
              value={draft.history}
              onChange={(e) => setDraft({ ...draft, history: e.target.value })}
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="submit"
              disabled={busy || reason.trim().length < 10}
              data-testid="amend-submit"
            >
              {busy ? "Saving…" : "Create new version"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAmendOpen(false)}
              data-testid="amend-cancel"
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      <div data-testid="intake-version-history">
        <h3 className="text-sm font-semibold text-[var(--sf-ink)]">Version history</h3>
        <ul className="mt-2 space-y-1 text-sm text-[var(--sf-muted)]">
          {sorted.map((v) => (
            <li key={v.id} data-testid="intake-version-row" data-version={v.versionNo}>
              Version {v.versionNo} · {v.status.replaceAll("_", " ")}
              {v.submittedAt ? ` · ${formatWhen(v.submittedAt)}` : ""}
              {v.supersedesId ? " · supersedes prior" : ""}
            </li>
          ))}
        </ul>
      </div>

      {latest && (latest.status === "SUBMITTED" || latest.status === "REVIEWED") ? (
        <ChartAiSummaryPanel
          intakeId={latest.id}
          canSummarise={allowedActions.includes("ai:summarise")}
          actorDisplayName={actorDisplayName}
        />
      ) : null}
    </div>
  );
}
