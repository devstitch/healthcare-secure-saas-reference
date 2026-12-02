"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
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
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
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
      <p className="text-sm text-[#64748B]" data-testid="privacy-emergency-loading">
        Loading review queue…
      </p>
    );
  }

  if (error) {
    return (
      <p className="text-sm text-[#B91C1C]" role="alert">
        {error}
      </p>
    );
  }

  if (items.length === 0) {
    return (
      <p
        className="rounded-2xl border border-dashed border-[#D7DEEA] bg-white p-6 text-sm text-[#64748B]"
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
            className="rounded-2xl border border-[#E6EAF2] bg-white p-5 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] sm:p-6"
            data-testid="privacy-emergency-item"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
                  <AlertTriangle className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-[#0F172A]" data-testid="privacy-em-patient">
                    {item.patient.legalName} · {item.patient.mrn}
                  </p>
                  <p className="text-sm text-[#64748B]">
                    Requested by {item.actorDisplayName} ({item.actorRole.replaceAll("_", " ")}) ·{" "}
                    {formatWhen(item.createdAt)} → {formatWhen(item.expiresAt)}
                  </p>
                  <p className="text-sm text-[#0F172A]">
                    <span className="text-[#64748B]">Reason: </span>
                    {item.reason}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant={open ? "outline" : "default"}
                data-testid="privacy-em-toggle"
                onClick={() => {
                  if (open) setExpandedId(null);
                  else void openGrant(item);
                }}
                className={cn(
                  "h-10 rounded-[10px] px-4",
                  open
                    ? "border-[#E2E8F0]"
                    : "bg-[#0C5FFC] text-white hover:bg-[#0A54E0]",
                )}
              >
                {open ? "Close" : "Review"}
              </Button>
            </div>

            {open ? (
              <div className="mt-5 space-y-5 border-t border-[#EEF2F7] pt-5">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">Accesses during grant</h3>
                  {accessLoading ? (
                    <p className="mt-2 text-sm text-[#64748B]">Loading audit…</p>
                  ) : accesses.length === 0 ? (
                    <p className="mt-2 text-sm text-[#64748B]">
                      No emergency-flagged accesses recorded in this window.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2" data-testid="privacy-em-accesses">
                      {accesses.map((a) => (
                        <li
                          key={a.id}
                          className="rounded-[12px] border border-[#EEF2F7] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#0F172A]"
                        >
                          {formatWhen(a.at)} — {friendlyAuditAction(a.action)}
                          {a.sections?.length ? ` (${a.sections.join(", ")})` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold text-[#0F172A]">Outcome</legend>
                  <div className="flex flex-wrap gap-2">
                    {OUTCOMES.map((o) => (
                      <label
                        key={o.value}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-2 rounded-[10px] border px-3.5 py-2 text-sm font-medium",
                          outcome === o.value
                            ? "border-[#0C5FFC] bg-[#E8F1FF] text-[#0C5FFC]"
                            : "border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]",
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

                <div className="space-y-1.5">
                  <Label
                    htmlFor={`notes-${item.id}`}
                    className="text-[0.75rem] font-medium text-[#64748B]"
                  >
                    Notes{outcome === "INAPPROPRIATE" ? " (required)" : " (optional)"}
                  </Label>
                  <textarea
                    id={`notes-${item.id}`}
                    data-testid="privacy-em-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    placeholder="Add review notes…"
                    className="w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#0C5FFC] focus:ring-2 focus:ring-[#0C5FFC]/20"
                  />
                </div>

                {formError ? (
                  <p className="text-sm text-[#B91C1C]" role="alert" data-testid="privacy-em-error">
                    {formError}
                  </p>
                ) : null}

                <Button
                  type="button"
                  data-testid="privacy-em-submit"
                  disabled={submitting}
                  onClick={() => void submitReview(item.id)}
                  className="h-11 rounded-[12px] bg-[#0C5FFC] px-5 font-medium text-white hover:bg-[#0A54E0]"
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
