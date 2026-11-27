"use client";

import { useState } from "react";
import { ApiError } from "@/client/api";
import { decideAiSummary, requestAiSummary } from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type DraftState = {
  id: string;
  summary: string;
};

type AcceptedState = {
  summary: string;
  acceptedBy: string;
};

type Props = {
  intakeId: string;
  /** When false, render nothing (flag off / not on care team). */
  canSummarise: boolean;
  actorDisplayName: string;
};

/**
 * AI intake summary UX (H26 / HC-17 / HC-19).
 * Plain-text only; accept/reject audited via API; never auto-inserted into the record.
 */
export function ChartAiSummaryPanel({ intakeId, canSummarise, actorDisplayName }: Props) {
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [accepted, setAccepted] = useState<AcceptedState | null>(null);

  if (!canSummarise) return null;

  async function runSummarise() {
    setBusy(true);
    setError(null);
    try {
      const res = await requestAiSummary(intakeId);
      setDraft({ id: res.id, summary: res.summary });
      setNoticeOpen(false);
      setAccepted(null);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 503 || err.code === "VENDOR_DISABLED")) {
        setError("AI summary is not available");
      } else {
        setError("Could not request an AI summary.");
      }
      setNoticeOpen(false);
    } finally {
      setBusy(false);
    }
  }

  async function onDecision(decision: "accept" | "reject") {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      await decideAiSummary(draft.id, decision);
      if (decision === "accept") {
        setAccepted({ summary: draft.summary, acceptedBy: actorDisplayName || "Clinician" });
      } else {
        setAccepted(null);
      }
      setDraft(null);
    } catch {
      setError("Could not save that decision.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 border-t border-[var(--sf-border)] pt-4" data-testid="chart-ai-summary">
      {error ? (
        <Alert variant="destructive" data-testid="ai-summary-error">
          {error}
        </Alert>
      ) : null}

      {!draft && !accepted ? (
        <div className="space-y-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="ai-summarise"
            disabled={busy || noticeOpen}
            onClick={() => {
              setError(null);
              setNoticeOpen(true);
            }}
          >
            Summarise with AI
          </Button>

          {noticeOpen ? (
            <div
              className="space-y-3 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-border)]/20 p-3 text-sm"
              data-testid="ai-summary-notice"
            >
              <p className="font-medium text-[var(--sf-ink)]">Before requesting an AI summary</p>
              <ul className="list-disc space-y-1 pl-5 text-[var(--sf-muted)]">
                <li>Only minimised clinical fields are sent — not name, MRN, contact, or IDs.</li>
                <li>Data goes to an approved vendor under a business associate agreement.</li>
                <li>The output is a draft. You must verify it before using it in care.</li>
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  data-testid="ai-summary-proceed"
                  disabled={busy}
                  onClick={() => void runSummarise()}
                >
                  {busy ? "Requesting…" : "Continue"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="ai-summary-cancel-notice"
                  disabled={busy}
                  onClick={() => setNoticeOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {draft ? (
        <div
          className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-3"
          data-testid="ai-summary-draft"
        >
          <p className="text-sm font-semibold text-[var(--sf-ink)]" data-testid="ai-generated-label">
            AI-generated draft — verify before use
          </p>
          {/* Plain text only — never dangerouslySetInnerHTML (H26-T2 / HC-19). */}
          <p
            className="whitespace-pre-wrap text-sm text-[var(--sf-ink)]"
            data-testid="ai-summary-text"
          >
            {draft.summary}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              data-testid="ai-summary-accept"
              disabled={busy}
              onClick={() => void onDecision("accept")}
            >
              Accept
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="ai-summary-reject"
              disabled={busy}
              onClick={() => void onDecision("reject")}
            >
              Reject
            </Button>
          </div>
        </div>
      ) : null}

      {accepted ? (
        <div
          className="space-y-2 rounded-lg border border-[var(--sf-border)] p-3"
          data-testid="ai-summary-accepted"
        >
          <p className="text-sm font-semibold text-[var(--sf-ink)]" data-testid="ai-generated-label">
            AI-generated — verified
          </p>
          <p className="text-xs text-[var(--sf-muted)]" data-testid="ai-summary-accepted-by">
            Accepted by {accepted.acceptedBy}
          </p>
          <p
            className="whitespace-pre-wrap text-sm text-[var(--sf-ink)]"
            data-testid="ai-summary-text"
          >
            {accepted.summary}
          </p>
        </div>
      ) : null}
    </div>
  );
}
