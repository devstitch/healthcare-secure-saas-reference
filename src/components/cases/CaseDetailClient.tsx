"use client";

import { useEffect, useState } from "react";
import { ApiError, getCase } from "@/client/api";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";

/**
 * Stub case detail for H6 — full UI in H8.
 * 403 and 404 both render NotFoundView (AC-01 UI).
 */
export function CaseDetailClient({ caseId }: { caseId: string }) {
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void getCase(caseId)
      .then((c) => {
        if (cancelled) return;
        // Display uses generic heading only — never put fullName/email in document.title.
        setTitle("Case review");
        void c;
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError) setError(err);
        else
          setError(new ApiError(500, "INTERNAL", "Something went wrong", "unknown"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [caseId]);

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

  if (error) {
    return (
      <p className="text-sm text-destructive" role="alert">
        Something went wrong
      </p>
    );
  }

  return (
    <main className="space-y-2">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">Case detail arrives in H8.</p>
    </main>
  );
}
