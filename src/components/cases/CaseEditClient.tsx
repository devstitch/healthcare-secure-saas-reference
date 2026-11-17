"use client";

import { useEffect, useState } from "react";
import { ApiError, getCase } from "@/client/api";
import { CaseForm } from "@/components/cases/CaseForm";
import { CaseReadOnly } from "@/components/cases/CaseReadOnly";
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

  if (!caseData.allowedActions.includes("update")) {
    return <CaseReadOnly caseData={caseData} />;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Edit case</h1>
      <CaseForm mode="edit" caseId={caseId} initialCase={caseData} />
    </div>
  );
}
