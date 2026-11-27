"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/client/api";
import {
  listEmergencyQueue,
  listPrivacyAudit,
  reviewEmergencyAccess,
  type EmergencyQueueItem,
  type EmergencyReviewOutcome,
  type PrivacyAuditEvent,
} from "@/client/api/healthcare";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { friendlyAuditAction } from "@/lib/privacy-audit-labels";
import { cn } from "@/lib/utils";

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(d);
}

const OUTCOMES: { value: EmergencyReviewOutcome; label: string }[] = [
  { value: "APPROPRIATE", label: "Appropriate" },
  { value: "INAPPROPRIATE", label: "Inappropriate" },
  { value: "NEEDS_FOLLOW_UP", label: "Needs follow-up" },
];

/**
 * Privacy officer emergency-access review queue (H29 checklist).
 * Notes required for INAPPROPRIATE; loads accesses during the grant from audit.
 */
export function PrivacyEmergencyQueue() {
  const [items, setItems] = useState<EmergencyQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [accesses, setAccesses] = useState<PrivacyAuditEvent[]>([]);
  const [accessLoading, setAccessLoading] = useState(false);
  const [outcome, setOutcome] = useState<EmergencyReviewOutcome>("APPROPRIATE");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listEmergencyQueue());
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function openGrant(item: EmergencyQueueItem) {
    setExpandedId(item.id);
    setOutcome("APPROPRIATE");
    setNotes("");
    setFormError(null);
    setAccessLoading(true);
    setAccesses([]);
    try {
      const res = await listPrivacyAudit({
        page: 1,
        size: 100,
        patientId: item.patient.id,
        from: item.createdAt,
        to: item.expiresAt,
        emergency: "true",
      });
      setAccesses(res.items);
    } catch {
      setAccesses([]);
    } finally {
      setAccessLoading(false);
    }
  }

  async function submitReview(grantId: string) {
    setFormError(null);
    if (outcome === "INAPPROPRIATE" && notes.trim().length < 1) {
      setFormError("Notes are required when marking Inappropriate.");
      return;
    }
    setSubmitting(true);
    try {
      await reviewEmergencyAccess(grantId, {
        outcome,
        notes: notes.trim() || undefined,
      });
      setExpandedId(null);
      await reload();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") {
        setFormError("Notes are required when marking Inappropriate.");
      } else {
        setFormError(err instanceof ApiError ? err.message : "Review failed.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <p className="text-sm text-[var(--sf-muted)]" data-testid="privacy-emergency-loading">
        Loading review queue…
      </p>
    );
  }

  if (error) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {error}
      </p>
    );
  }

  if (items.length === 0) {
    return (
      <p
        className="rounded-xl border border-dashed border-[var(--sf-border)] bg-white p-6 text-sm text-[var(--sf-muted)]"
        data-testid="privacy-emergency-empty"
      >
        No pending emergency-access grants to review.
      </p>
    );
  }

  return (
    <ul className="space-y-4" data-testid="privacy-emergency-queue">
      {items.map((item) => {
        const open = expandedId === item.id;
        return (
          <li
            key={item.id}
            className="rounded-2xl border border-[var(--sf-border)] bg-white p-4 sm:p-5"
            data-testid="privacy-emergency-item"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-medium text-[var(--sf-ink)]" data-testid="privacy-em-patient">
                  {item.patient.legalName} · {item.patient.mrn}
                </p>
                <p className="text-sm text-[var(--sf-muted)]">
                  Requested by {item.actorDisplayName} ({item.actorRole.replaceAll("_", " ")}) ·{" "}
                  {formatWhen(item.createdAt)} → {formatWhen(item.expiresAt)}
                </p>
                <p className="text-sm text-[var(--sf-ink)]">
                  <span className="text-[var(--sf-muted)]">Reason: </span>
                  {item.reason}
                </p>
              </div>
              <Button
                type="button"
                variant={open ? "outline" : "default"}
                data-testid="privacy-em-toggle"
                onClick={() => {
                  if (open) setExpandedId(null);
                  else void openGrant(item);
                }}
              >
                {open ? "Close" : "Review"}
              </Button>
            </div>

            {open ? (
              <div className="mt-4 space-y-4 border-t border-[var(--sf-border)] pt-4">
                <div>
                  <h3 className="text-sm font-medium text-[var(--sf-ink)]">
                    Accesses during grant
                  </h3>
                  {accessLoading ? (
                    <p className="mt-2 text-sm text-[var(--sf-muted)]">Loading audit…</p>
                  ) : accesses.length === 0 ? (
                    <p className="mt-2 text-sm text-[var(--sf-muted)]">
                      No emergency-flagged accesses recorded in this window.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1" data-testid="privacy-em-accesses">
                      {accesses.map((a) => (
                        <li
                          key={a.id}
                          className="rounded-lg bg-[var(--sf-surface)] px-3 py-2 text-sm"
                        >
                          {formatWhen(a.at)} — {friendlyAuditAction(a.action)}
                          {a.sections?.length ? ` (${a.sections.join(", ")})` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Outcome</legend>
                  <div className="flex flex-wrap gap-3">
                    {OUTCOMES.map((o) => (
                      <label
                        key={o.value}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm",
                          outcome === o.value
                            ? "border-[var(--sf-blue)] bg-[var(--sf-blue)]/5"
                            : "border-[var(--sf-border)]",
                        )}
                      >
                        <input
                          type="radio"
                          name={`outcome-${item.id}`}
                          value={o.value}
                          checked={outcome === o.value}
                          data-testid={`privacy-em-outcome-${o.value}`}
                          onChange={() => setOutcome(o.value)}
                        />
                        {o.label}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="space-y-1">
                  <Label htmlFor={`notes-${item.id}`}>
                    Notes{outcome === "INAPPROPRIATE" ? " (required)" : " (optional)"}
                  </Label>
                  <textarea
                    id={`notes-${item.id}`}
                    data-testid="privacy-em-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    className="w-full rounded-xl border border-[var(--sf-border)] bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
                  />
                </div>

                {formError ? (
                  <p className="text-sm text-destructive" role="alert" data-testid="privacy-em-error">
                    {formError}
                  </p>
                ) : null}

                <Button
                  type="button"
                  data-testid="privacy-em-submit"
                  disabled={submitting}
                  onClick={() => void submitReview(item.id)}
                >
                  {submitting ? "Submitting…" : "Submit review"}
                </Button>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
