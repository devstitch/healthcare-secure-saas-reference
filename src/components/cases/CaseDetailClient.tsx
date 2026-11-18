"use client";

import Link from "next/link";
import { ArrowLeft, FileText, MapPin, Phone, User } from "lucide-react";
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

function shortId(id: string): string {
  return id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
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
    void getCase(caseId)
      .then(applyCase)
      .catch(() => undefined);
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

  const teamMessage = rawCase ? infoRequestMessageFromCase(rawCase) : null;
  const uiActions = customerActionsFromAllowed(caseData.allowedActions);
  const canRespond = uiActions.includes("respond");
  // H8-T4: never read or render notes — even if a malformed mock includes them.
  const notesPresent = rawCase != null && "notes" in rawCase;
  void notesPresent;

  return (
    <main className="pb-16 text-[var(--sf-ink)]">
      {/* Banner */}
      <section className="relative overflow-hidden border-b border-[var(--sf-border)] bg-[var(--sf-surface)] px-4 py-6 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_0%,rgba(21,185,254,0.14),transparent_50%),radial-gradient(ellipse_at_5%_50%,rgba(12,95,252,0.08),transparent_45%)]"
          aria-hidden
        />
        <div className="relative space-y-4">
          <Link
            href="/cases"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--sf-blue)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to my cases
          </Link>

          <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[clamp(1.5rem,2.5vw,1.875rem)] font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">
                  Your case
                </h1>
                <CaseStatusBadge status={caseData.status} />
              </div>
              <p className="font-mono text-xs text-[var(--sf-muted)]">{shortId(caseData.id)}</p>
              <p className="max-w-xl text-sm text-[var(--sf-muted)]">
                Review your intake details, documents, and status. Available actions follow the
                server-enforced lifecycle.
              </p>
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
        </div>
      </section>

      <div className="space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {actionError ? <Alert variant="destructive">{actionError}</Alert> : null}

        {canRespond && !showRespond ? (
          <Alert className="border-[var(--sf-border)] bg-[var(--sf-surface-high)] text-[var(--sf-ink)]">
            <span data-testid="info-request-message">
              {teamMessage ?? "The SecureFlow team has requested more information."}
            </span>
          </Alert>
        ) : null}

        {canRespond && showRespond ? (
          <div className="rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6">
            <CaseRespondForm
              teamMessage={teamMessage ?? "The SecureFlow team has requested more information."}
              submitting={submitting}
              onCancel={() => setShowRespond(false)}
              onSubmit={handleRespond}
            />
          </div>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          {/* Summary */}
          <section
            aria-labelledby="case-summary-heading"
            className="rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6"
          >
            <h2
              id="case-summary-heading"
              className="mb-4 text-lg font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]"
            >
              Summary
            </h2>
            <dl className="grid gap-4 text-sm sm:grid-cols-2" data-testid="case-summary">
              <Field icon={User} label="Full name" value={caseData.fullName} />
              <Field label="Date of birth" value={caseData.dateOfBirth} />
              <Field icon={Phone} label="Phone" value={caseData.phone} />
              <Field label="National ID" value={caseData.nationalId} mono />
              <div className="sm:col-span-2">
                <Field
                  icon={MapPin}
                  label="Address"
                  value={`${caseData.address.line1}, ${caseData.address.city}, ${caseData.address.country}`}
                />
              </div>
              <div className="sm:col-span-2">
                <Field label="Reason" value={caseData.reason} />
              </div>
            </dl>
          </section>

          {/* Timeline */}
          <div className="rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6">
            <CaseStatusTimeline entries={timeline} />
          </div>
        </div>

        {/* Documents */}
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
          {caseData.allowedActions.includes("upload") ? (
            <div className="mt-4 border-t border-[var(--sf-border)] pt-4">
              <DocumentUploader
                ref={uploaderRef}
                caseId={caseId}
                documentCount={caseData.documents.length}
                onUploaded={handleUploaded}
              />
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

function Field({
  label,
  value,
  icon: Icon,
  mono,
}: {
  label: string;
  value: string;
  icon?: typeof User;
  mono?: boolean;
}) {
  return (
    <div className="rounded-xl bg-[var(--sf-surface)]/70 px-3 py-2.5">
      <dt className="mb-1 flex items-center gap-1.5 text-[0.6875rem] font-medium uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
        {Icon ? <Icon className="h-3.5 w-3.5 text-[var(--sf-blue)]" aria-hidden /> : null}
        {label}
      </dt>
      <dd className={mono ? "font-mono text-sm text-[var(--sf-ink)]" : "text-sm text-[var(--sf-ink)]"}>
        {value}
      </dd>
    </div>
  );
}
