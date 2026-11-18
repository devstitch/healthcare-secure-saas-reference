"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, getCase } from "@/client/api";
import { CaseForm } from "@/components/cases/CaseForm";
import { CaseReadOnly } from "@/components/cases/CaseReadOnly";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";
import type { CustomerCaseView } from "@/shared/types/dto";

function asCustomerView(data: unknown): CustomerCaseView | null {
  if (!data || typeof data !== "object") return null;
  const c = data as CustomerCaseView;
  if (typeof c.id !== "string" || typeof c.nationalId !== "string") return null;
  if (!c.address || typeof c.address !== "object" || !("line1" in c.address)) {
    // Team/admin city-only views — treat as non-editable customer form shape missing.
    return null;
  }
  return c;
}

function shortId(id: string): string {
  return id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
}

export function CaseEditClient({
  caseId,
  initialCase,
}: {
  caseId: string;
  initialCase?: unknown;
}) {
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!initialCase);
  const [caseData, setCaseData] = useState<CustomerCaseView | null>(() =>
    initialCase ? asCustomerView(initialCase) : null,
  );

  useEffect(() => {
    if (initialCase) {
      const view = asCustomerView(initialCase);
      if (!view) {
        setError(new ApiError(404, "NOT_FOUND", "Resource not found", "unknown"));
        setLoading(false);
      }
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void getCase(caseId)
      .then((c) => {
        if (cancelled) return;
        const view = asCustomerView(c);
        if (!view) {
          setError(new ApiError(404, "NOT_FOUND", "Resource not found", "unknown"));
          return;
        }
        setCaseData(view);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError) setError(err);
        else setError(new ApiError(500, "INTERNAL", "Something went wrong", "unknown"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [caseId, initialCase]);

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

  if (!caseData.allowedActions.includes("update")) {
    return <CaseReadOnly caseData={caseData} />;
  }

  return (
    <main className="pb-16 text-[var(--sf-ink)]">
      <section className="relative overflow-hidden border-b border-[var(--sf-border)] bg-[var(--sf-surface)] px-4 py-6 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_0%,rgba(21,185,254,0.14),transparent_50%),radial-gradient(ellipse_at_5%_50%,rgba(12,95,252,0.08),transparent_45%)]"
          aria-hidden
        />
        <div className="relative space-y-4">
          <Link
            href={`/cases/${caseId}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--sf-blue)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to case
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[clamp(1.5rem,2.5vw,1.875rem)] font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">
              Edit case
            </h1>
            <CaseStatusBadge status={caseData.status} />
          </div>
          <p className="font-mono text-xs text-[var(--sf-muted)]">{shortId(caseData.id)}</p>
          <p className="max-w-xl text-sm text-[var(--sf-muted)]">
            Update intake details while this case is still editable. National ID stays masked unless
            you replace it.
          </p>
        </div>
      </section>

      <div className="px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6">
          <CaseForm mode="edit" caseId={caseId} initialCase={caseData} />
        </div>
      </div>
    </main>
  );
}
