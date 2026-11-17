"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  getCase,
  listUsers,
  transitionCase,
  type CaseView,
} from "@/client/api";
import { BreakGlassBanner } from "@/components/admin/BreakGlassBanner";
import {
  BreakGlassDialog,
  type BreakGlassStarted,
} from "@/components/admin/BreakGlassDialog";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { DocumentList } from "@/components/cases/DocumentList";
import { MaskedField } from "@/components/cases/MaskedField";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { AdminCaseView, UserView } from "@/shared/types/dto";

function asAdminCase(c: CaseView): AdminCaseView | null {
  if (!c || typeof c !== "object") return null;
  if (!("ownerId" in c)) return null;
  return c as AdminCaseView;
}

function addressDisplay(address: AdminCaseView["address"]): string {
  if ("line1" in address) {
    return `${address.line1}, ${address.city}, ${address.country}`;
  }
  return `${address.city}, ${address.country}`;
}

export function AdminCaseDetailClient({
  caseId,
  initialCase,
  initialUsers,
}: {
  caseId: string;
  initialCase?: CaseView;
  initialUsers?: UserView[];
}) {
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!initialCase);
  const [caseData, setCaseData] = useState<AdminCaseView | null>(() =>
    initialCase ? asAdminCase(initialCase) : null,
  );
  const [users, setUsers] = useState<UserView[]>(initialUsers ?? []);
  const [actionError, setActionError] = useState<string | null>(null);
  const [breakGlassOpen, setBreakGlassOpen] = useState(false);
  const [activeGrant, setActiveGrant] = useState<BreakGlassStarted | null>(null);
  const [busy, setBusy] = useState(false);
  const breakGlassBtnRef = useRef<HTMLButtonElement>(null);
  const seededRef = useRef(Boolean(initialCase));

  const applyCase = useCallback((c: CaseView) => {
    setCaseData(asAdminCase(c));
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

  useEffect(() => {
    if (initialUsers && initialUsers.length > 0) return;
    void listUsers()
      .then((res) => setUsers(res.items))
      .catch(() => {
        /* assignee label is best-effort */
      });
  }, [initialUsers]);

  const onBreakGlassExpired = useCallback(async () => {
    setActiveGrant(null);
    await load();
  }, [load]);

  async function onReopen() {
    setActionError(null);
    setBusy(true);
    try {
      await transitionCase(caseId, { to: "IN_REVIEW", reason: "Admin reopen" });
      await load();
    } catch {
      setActionError("Something went wrong");
    } finally {
      setBusy(false);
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
  const canDownload = caseData.allowedActions.includes("download");
  const canReopen = caseData.allowedActions.includes("transition:IN_REVIEW");
  const assignee =
    users.find((u) => u.id === caseData.assignedToId)?.email ??
    (caseData.assignedToId ? "Assigned" : "Unassigned");

  return (
    <main className="space-y-6" data-testid="admin-case-detail">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/cases">Back</Link>
          </Button>
          <h1 className="text-2xl font-semibold">Case</h1>
          <CaseStatusBadge status={caseData.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          {canReopen ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => void onReopen()}
              data-testid="reopen-case"
            >
              Reopen
            </Button>
          ) : null}
          <Button
            ref={breakGlassBtnRef}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setBreakGlassOpen(true)}
            data-testid="open-break-glass"
          >
            Break-glass
          </Button>
        </div>
      </header>

      {activeGrant ? (
        <BreakGlassBanner grant={activeGrant} onExpired={() => void onBreakGlassExpired()} />
      ) : null}

      {actionError ? <Alert variant="destructive">{actionError}</Alert> : null}

      <p className="text-sm text-muted-foreground">Assignee: {assignee}</p>

      <section aria-labelledby="admin-summary-heading" className="space-y-4">
        <h2 id="admin-summary-heading" className="text-lg font-semibold">
          Summary
        </h2>
        <dl className="grid gap-4 text-sm sm:grid-cols-2" data-testid="admin-case-summary">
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

      <section aria-labelledby="admin-docs-heading" className="space-y-2">
        <h2 id="admin-docs-heading" className="text-lg font-semibold">
          Documents
        </h2>
        <DocumentList documents={caseData.documents} canDownload={canDownload} />
        {!canDownload ? (
          <p className="text-sm text-muted-foreground">
            Download requires an active break-glass grant.
          </p>
        ) : null}
      </section>

      <BreakGlassDialog
        open={breakGlassOpen}
        caseId={caseId}
        onClose={() => setBreakGlassOpen(false)}
        onStarted={(grant) => {
          setActiveGrant(grant);
          void load();
        }}
        returnFocusRef={breakGlassBtnRef}
      />
    </main>
  );
}
