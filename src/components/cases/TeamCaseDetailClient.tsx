"use client";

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
      // Refresh to pick up server ordering / sanitised body if any.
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
      <p className="text-sm text-muted-foreground" role="status">
        Loading…
      </p>
    );
  }

  if (error && isResourceUnavailable(error)) {
    return <ResourceNotFound error={error} />;
  }

  if (error || !caseData) {
    return (
      <p className="text-sm text-destructive" role="alert">
        Something went wrong
      </p>
    );
  }

  const canReveal = caseData.allowedActions.includes("reveal");

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Case review</h1>
        <CaseStatusBadge status={caseData.status} />
      </header>

      {actionError ? <Alert variant="destructive">{actionError}</Alert> : null}

      <section aria-labelledby="team-summary-heading" className="space-y-4">
        <h2 id="team-summary-heading" className="text-lg font-semibold">
          Summary
        </h2>
        <dl className="grid gap-4 text-sm sm:grid-cols-2" data-testid="team-case-summary">
          <div>
            <dt className="text-muted-foreground">Full name</dt>
            <dd>{caseData.fullName}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Date of birth</dt>
            <dd>{caseData.dateOfBirth}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Reason</dt>
            <dd>{caseData.reason}</dd>
          </div>
        </dl>
        <div className="grid gap-4 sm:grid-cols-2">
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
          <MaskedField
            label="Address"
            field="address"
            value={addressDisplay(caseData.address)}
            display={addressDisplay(caseData.address)}
            canReveal={canReveal}
            caseId={caseId}
          />
        </div>
      </section>

      <section aria-labelledby="docs-heading" className="space-y-2">
        <h2 id="docs-heading" className="text-lg font-semibold">
          Documents
        </h2>
        <DocumentList
          documents={caseData.documents}
          canDownload={caseData.allowedActions.includes("download")}
        />
      </section>

      <TeamTransitionPanel
        allowedActions={caseData.allowedActions}
        submitting={submitting}
        onTransition={handleTransition}
      />

      <TeamNotesPanel notes={notes} submitting={noteSubmitting} onAdd={handleAddNote} />
    </main>
  );
}
