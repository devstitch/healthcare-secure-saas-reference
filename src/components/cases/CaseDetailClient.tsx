"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  getCase,
  transitionCase,
  uploadCaseDocument,
  type CaseView,
} from "@/client/api";
import { CaseActionsBar } from "@/components/cases/CaseActionsBar";
import { CaseRespondForm } from "@/components/cases/CaseRespondForm";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { CaseStatusTimeline } from "@/components/cases/CaseStatusTimeline";
import { customerActionsFromAllowed } from "@/components/cases/customer-actions";
import { DocumentList } from "@/components/cases/DocumentList";
import {
  DocumentUploader,
  type DocumentUploaderHandle,
} from "@/components/cases/DocumentUploader";
import {
  infoRequestMessageFromCase,
  statusTimelineFromCase,
  type StatusTimelineEntry,
} from "@/components/cases/status-timeline";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";
import { Alert } from "@/components/ui/alert";
import type { CustomerCaseView, DocumentMeta } from "@/shared/types/dto";

function asCustomerDetail(data: CaseView): CustomerCaseView | null {
  if (!data || typeof data !== "object") return null;
  if (typeof data.id !== "string" || typeof data.status !== "string") return null;
  if (!data.address || typeof data.address !== "object") return null;
  if (!("line1" in data.address)) return null;
  return data as CustomerCaseView;
}

export function CaseDetailClient({
  caseId,
  initialCase,
}: {
  caseId: string;
  initialCase?: CaseView;
}) {
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!initialCase);
  const [caseData, setCaseData] = useState<CustomerCaseView | null>(() =>
    initialCase ? asCustomerDetail(initialCase) : null,
  );
  const [rawCase, setRawCase] = useState<Record<string, unknown> | null>(() =>
    initialCase ? (initialCase as unknown as Record<string, unknown>) : null,
  );
  const [timeline, setTimeline] = useState<StatusTimelineEntry[]>(() => {
    if (!initialCase) return [];
    const raw = initialCase as unknown as Record<string, unknown>;
    return statusTimelineFromCase({
      status: initialCase.status,
      statusHistory: raw.statusHistory,
    });
  });
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showRespond, setShowRespond] = useState(false);
  const uploaderRef = useRef<DocumentUploaderHandle>(null);
  const seededRef = useRef(Boolean(initialCase));

  const applyCase = useCallback((c: CaseView, opts?: { appendStatus?: string }) => {
    const customer = asCustomerDetail(c);
    setCaseData(customer);
    const raw = c as unknown as Record<string, unknown>;
    setRawCase(raw);
    const fromApi = statusTimelineFromCase({
      status: c.status,
      statusHistory: raw.statusHistory,
    });
    if (Array.isArray(raw.statusHistory) && (raw.statusHistory as unknown[]).length > 0) {
      setTimeline(fromApi);
      return;
    }
    if (opts?.appendStatus) {
      const appended = opts.appendStatus;
      setTimeline((prev) => {
        const base = prev.length > 0 ? prev : fromApi;
        const last = base[base.length - 1];
        if (last?.status === appended) return base;
        return [...base, { status: appended, at: new Date().toISOString() }];
      });
      return;
    }
    setTimeline(fromApi);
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

  async function handleSubmitConfirm() {
    if (!caseData) return;
    setActionError(null);
    setSubmitting(true);
    try {
      const result = await transitionCase(caseId, { to: "SUBMITTED" });
      const refreshed = await getCase(caseId);
      applyCase(refreshed, { appendStatus: result.status });
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 409) {
        setActionError(
          "This case cannot be submitted yet. Add at least one document, then try again.",
        );
        return;
      }
      setActionError("Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  function handleUploaded(doc: DocumentMeta) {
    setCaseData((prev) => {
      if (!prev) return prev;
      const exists = prev.documents.some((d) => d.id === doc.id);
      if (exists) return prev;
      return { ...prev, documents: [...prev.documents, doc] };
    });
    void getCase(caseId).then(applyCase).catch(() => undefined);
  }

  async function handleRespond(input: { reason: string; file: File | null }) {
    setActionError(null);
    setSubmitting(true);
    try {
      if (input.file) {
        await uploadCaseDocument(caseId, input.file, input.file.name);
      }
      const payload =
        input.reason.length >= 10
          ? { to: "IN_REVIEW" as const, reason: input.reason }
          : { to: "IN_REVIEW" as const };
      const result = await transitionCase(caseId, payload);
      const refreshed = await getCase(caseId);
      applyCase(refreshed, { appendStatus: result.status });
      setShowRespond(false);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") {
        setActionError("Add a response or a new document before continuing.");
      } else if (err instanceof ApiError && err.status === 409) {
        setActionError("This case cannot be updated right now. Refresh and try again.");
      } else {
        setActionError("Something went wrong");
      }
    } finally {
      setSubmitting(false);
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

  const teamMessage = rawCase ? infoRequestMessageFromCase(rawCase) : null;
  const uiActions = customerActionsFromAllowed(caseData.allowedActions);
  const canRespond = uiActions.includes("respond");
  // H8-T4: never read or render notes — even if a malformed mock includes them.
  const notesPresent = rawCase != null && "notes" in rawCase;
  void notesPresent;

  return (
    <main className="space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">Your case</h1>
          <CaseStatusBadge status={caseData.status} />
        </div>
        <CaseActionsBar
          caseId={caseId}
          allowedActions={caseData.allowedActions}
          submitting={submitting}
          onSubmitConfirm={() => void handleSubmitConfirm()}
          onRespond={() => setShowRespond(true)}
          onUploadClick={() => uploaderRef.current?.openFilePicker()}
        />
      </header>

      {actionError ? <Alert variant="destructive">{actionError}</Alert> : null}

      <section aria-labelledby="case-summary-heading" className="space-y-3">
        <h2 id="case-summary-heading" className="text-lg font-semibold">
          Summary
        </h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-2" data-testid="case-summary">
          <div>
            <dt className="text-muted-foreground">Full name</dt>
            <dd>{caseData.fullName}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Date of birth</dt>
            <dd>{caseData.dateOfBirth}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Phone</dt>
            <dd>{caseData.phone}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">National ID</dt>
            <dd>{caseData.nationalId}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Address</dt>
            <dd>
              {caseData.address.line1}, {caseData.address.city}, {caseData.address.country}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Reason</dt>
            <dd>{caseData.reason}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="docs-heading" className="space-y-3">
        <h2 id="docs-heading" className="text-lg font-semibold">
          Documents
        </h2>
        <DocumentList
          documents={caseData.documents}
          canDownload={caseData.allowedActions.includes("download")}
        />
      </section>

      {caseData.allowedActions.includes("upload") ? (
        <DocumentUploader
          ref={uploaderRef}
          caseId={caseId}
          documentCount={caseData.documents.length}
          onUploaded={handleUploaded}
        />
      ) : null}

      <CaseStatusTimeline entries={timeline} />

      {canRespond && !showRespond ? (
        <Alert>
          <span data-testid="info-request-message">
            {teamMessage ?? "The SecureFlow team has requested more information."}
          </span>
        </Alert>
      ) : null}

      {canRespond && showRespond ? (
        <CaseRespondForm
          teamMessage={teamMessage ?? "The SecureFlow team has requested more information."}
          submitting={submitting}
          onCancel={() => setShowRespond(false)}
          onSubmit={handleRespond}
        />
      ) : null}
    </main>
  );
}
