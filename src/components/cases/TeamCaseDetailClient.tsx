"use client";

import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  addCaseNote,
  getCase,
  transitionCase,
  type CaseView,
} from "@/client/api";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { DocumentList } from "@/components/cases/DocumentList";
import { MaskedField } from "@/components/cases/MaskedField";
import { TeamNotesPanel, type TeamNote } from "@/components/cases/TeamNotesPanel";
import { TeamTransitionPanel } from "@/components/cases/TeamTransitionPanel";
import { CONFLICT_REFRESH_MESSAGE } from "@/components/cases/team-transitions";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";
import { Alert } from "@/components/ui/alert";
import type { TeamCaseView } from "@/shared/types/dto";

function asTeamView(data: CaseView): TeamCaseView | null {
  if (!data || typeof data !== "object") return null;
  if (typeof data.id !== "string" || typeof data.status !== "string") return null;
  if (!data.address || typeof data.address !== "object") return null;
  // Team view is city-only (no line1). Customer full address is rejected here.
  if ("line1" in data.address) return null;
  return data as TeamCaseView;
}

function addressDisplay(address: { city: string; country: string }): string {
  return `${address.city}, ${address.country}`;
}

function shortId(id: string): string {
  return id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
}

export function TeamCaseDetailClient({
  caseId,
  initialCase,
}: {
  caseId: string;
  initialCase?: CaseView;
}) {
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!initialCase);
  const [caseData, setCaseData] = useState<TeamCaseView | null>(() =>
    initialCase ? asTeamView(initialCase) : null,
  );
  const [notes, setNotes] = useState<TeamNote[]>(() => {
    const team = initialCase ? asTeamView(initialCase) : null;
    return team?.internalNotes ?? [];
  });
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [noteSubmitting, setNoteSubmitting] = useState(false);
  const seededRef = useRef(Boolean(initialCase));

  const applyCase = useCallback((c: CaseView) => {
    const team = asTeamView(c);
    setCaseData(team);
    setNotes(team?.internalNotes ?? []);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const c = await getCase(caseId);
      applyCase(c);
    } catch (err: unknown) {
      if (err instanceof ApiError) setError(err);
      else setError(new ApiError(500, "INTERNAL", "Something went wrong", "unknown"));
    } finally {
      setLoading(false);
    }
  }, [applyCase, caseId]);

  useEffect(() => {
    if (seededRef.current) {
      seededRef.current = false;
      return;
    }
    void load();
  }, [load]);

  async function handleTransition(input: {
    to: "IN_REVIEW" | "INFO_REQUESTED" | "APPROVED" | "REJECTED";
    reason: string;
  }) {
    setActionError(null);
    setSubmitting(true);
    try {
      const payload =
        input.reason.trim().length > 0
          ? { to: input.to, reason: input.reason.trim() }
          : { to: input.to };
      await transitionCase(caseId, payload);
      const refreshed = await getCase(caseId);
      applyCase(refreshed);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 409) {
        setActionError(CONFLICT_REFRESH_MESSAGE);
        return;
      }
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
        setError(err);
        return;
      }
      setActionError("Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddNote(body: string) {
    setActionError(null);
    setNoteSubmitting(true);
    try {
      const created = await addCaseNote(caseId, { body });
      setNotes((prev) => [
        ...prev,
        { id: created.id, body, createdAt: new Date().toISOString() },
      ]);
      try {
        const refreshed = await getCase(caseId);
        applyCase(refreshed);
      } catch {
        // Keep optimistic note if refresh fails.
      }
    } catch (err: unknown) {
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
        setError(err);
        return;
      }
      setActionError("Could not save note");
    } finally {
      setNoteSubmitting(false);
    }
  }

  if (loading) {
    return (
      <p className="px-6 py-10 text-sm text-[var(--sf-muted)]" role="status">
        Loading…
      </p>
    );
  }

  if (error && isResourceUnavailable(error)) {
    return (
      <div className="px-4 py-8 sm:px-6 lg:px-8">
        <ResourceNotFound error={error} />
      </div>
    );
  }

  if (error || !caseData) {
    return (
      <p className="px-6 py-10 text-sm text-destructive" role="alert">
        Something went wrong
      </p>
    );
  }

  const canReveal = caseData.allowedActions.includes("reveal");

  return (
    <main className="pb-16 text-[var(--sf-ink)]">
      <section className="relative overflow-hidden border-b border-[var(--sf-border)] bg-[var(--sf-surface)] px-4 py-6 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_0%,rgba(21,185,254,0.14),transparent_50%),radial-gradient(ellipse_at_5%_50%,rgba(12,95,252,0.08),transparent_45%)]"
          aria-hidden
        />
        <div className="relative space-y-4">
          <Link
            href="/review"
            className="inline-flex items-center gap-1.5 text-sm font-normal text-[var(--sf-blue)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to assigned cases
          </Link>
          <header className="flex flex-wrap items-center gap-3">
            <h1 className="text-[clamp(1.5rem,2.5vw,1.875rem)] font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">
              Case review
            </h1>
            <CaseStatusBadge status={caseData.status} />
          </header>
          <p className="font-mono text-xs text-[var(--sf-muted)]">{shortId(caseData.id)}</p>
          <p className="max-w-xl text-sm text-[var(--sf-muted)]">
            Review masked intake data, documents, and notes. Reveal and transitions follow{" "}
            <span className="font-normal text-[var(--sf-ink)]">allowedActions</span> from the
            server.
          </p>
        </div>
      </section>

      <div className="space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {actionError ? <Alert variant="destructive">{actionError}</Alert> : null}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <section
            aria-labelledby="team-summary-heading"
            className="rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6"
          >
            <h2
              id="team-summary-heading"
              className="mb-4 text-lg font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]"
            >
              Summary
            </h2>
            <dl
              className="mb-4 grid gap-3 text-sm sm:grid-cols-2"
              data-testid="team-case-summary"
            >
              <Field label="Full name" value={caseData.fullName} />
              <Field label="Date of birth" value={caseData.dateOfBirth} />
              <div className="sm:col-span-2">
                <Field label="Reason" value={caseData.reason} />
              </div>
            </dl>
            <div className="grid gap-3 sm:grid-cols-2">
              <MaskedField
                label="Phone"
                field="phone"
                value={caseData.phone}
                canReveal={canReveal}
                caseId={caseId}
              />
              <MaskedField
                label="National ID"
                field="nationalId"
                value={caseData.nationalId}
                canReveal={canReveal}
                caseId={caseId}
              />
              <div className="sm:col-span-2">
                <MaskedField
                  label="Address"
                  field="address"
                  value={addressDisplay(caseData.address)}
                  display={addressDisplay(caseData.address)}
                  canReveal={canReveal}
                  caseId={caseId}
                />
              </div>
            </div>
          </section>

          <TeamTransitionPanel
            allowedActions={caseData.allowedActions}
            submitting={submitting}
            onTransition={handleTransition}
          />
        </div>

        <section
          aria-labelledby="docs-heading"
          className="rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6"
        >
          <div className="mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5 text-[var(--sf-blue)]" aria-hidden />
            <h2
              id="docs-heading"
              className="text-lg font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]"
            >
              Documents
            </h2>
          </div>
          <DocumentList
            documents={caseData.documents}
            canDownload={caseData.allowedActions.includes("download")}
          />
        </section>

        <div className="rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6">
          <TeamNotesPanel notes={notes} submitting={noteSubmitting} onAdd={handleAddNote} />
        </div>
      </div>
    </main>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[var(--sf-surface)]/70 px-3 py-2.5">
      <dt className="mb-1 text-[0.6875rem] font-normal uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
        {label}
      </dt>
      <dd className="text-sm text-[var(--sf-ink)]">{value}</dd>
    </div>
  );
}
