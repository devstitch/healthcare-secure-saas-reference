"use client";

import Link from "next/link";
import { ArrowLeft, FileText, ShieldAlert } from "lucide-react";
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
import { ReopenCaseDialog } from "@/components/admin/ReopenCaseDialog";
import { sfOutlineBtn } from "@/components/cases/case-form-styles";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { DocumentList } from "@/components/cases/DocumentList";
import { MaskedField } from "@/components/cases/MaskedField";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { AdminCaseView, UserView } from "@/shared/types/dto";

/** Break-glass button: darker orange for ≥4.5:1 contrast on white (F-27). */
const BREAK_GLASS_BTN =
  "rounded-[4px] border-[#9a3412]/45 text-[#9a3412] hover:bg-[#fff7f0]";

function asAdminCase(c: CaseView): AdminCaseView | null {
  if (!c || typeof c !== "object") return null;
  if (!("ownerId" in c)) return null;
  return c as AdminCaseView;
}

function grantFromCase(c: AdminCaseView | null): BreakGlassStarted | null {
  if (!c?.breakGlassExpiresAt) return null;
  if (Date.parse(c.breakGlassExpiresAt) <= Date.now()) return null;
  return {
    caseId: c.id,
    reason: c.breakGlassReason ?? "Break-glass active",
    expiresAt: c.breakGlassExpiresAt,
  };
}

function addressDisplay(address: AdminCaseView["address"]): string {
  if ("line1" in address) {
    return `${address.line1}, ${address.city}, ${address.country}`;
  }
  return `${address.city}, ${address.country}`;
}

function shortId(id: string): string {
  return id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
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
  const [reopenOpen, setReopenOpen] = useState(false);
  const [activeGrant, setActiveGrant] = useState<BreakGlassStarted | null>(() =>
    grantFromCase(initialCase ? asAdminCase(initialCase) : null),
  );
  const [busy, setBusy] = useState(false);
  const breakGlassBtnRef = useRef<HTMLButtonElement>(null);
  const reopenBtnRef = useRef<HTMLButtonElement>(null);
  const seededRef = useRef(Boolean(initialCase));

  const applyCase = useCallback((c: CaseView) => {
    const admin = asAdminCase(c);
    setCaseData(admin);
    setActiveGrant(grantFromCase(admin));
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

  async function onReopen(reason: string) {
    setActionError(null);
    setBusy(true);
    try {
      await transitionCase(caseId, { to: "IN_REVIEW", reason });
      await load();
    } catch {
      setActionError("Something went wrong");
      throw new Error("reopen_failed");
    } finally {
      setBusy(false);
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
  const canDownload = caseData.allowedActions.includes("download");
  const canReopen = caseData.allowedActions.includes("transition:IN_REVIEW");
  const assignee =
    users.find((u) => u.id === caseData.assignedToId)?.email ??
    (caseData.assignedToId ? "Assigned" : "Unassigned");

  return (
    <main className="pb-16 text-[var(--sf-ink)]" data-testid="admin-case-detail">
      <section className="relative overflow-hidden border-b border-[var(--sf-border)] bg-[var(--sf-surface)] px-4 py-6 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_0%,rgba(21,185,254,0.14),transparent_50%),radial-gradient(ellipse_at_5%_50%,rgba(12,95,252,0.08),transparent_45%)]"
          aria-hidden
        />
        <div className="relative space-y-4">
          <Link
            href="/admin/cases"
            className="inline-flex items-center gap-1.5 text-sm font-normal text-[var(--sf-blue)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to cases
          </Link>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <header className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[clamp(1.5rem,2.5vw,1.875rem)] font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">
                  Case
                </h1>
                <CaseStatusBadge status={caseData.status} />
              </div>
              <p className="font-mono text-xs text-[var(--sf-muted)]">{shortId(caseData.id)}</p>
              <p className="text-sm text-[var(--sf-muted)]">
                Assignee:{" "}
                <span className="font-normal text-[var(--sf-ink)]">{assignee}</span>
              </p>
            </header>
            <div className="flex flex-wrap gap-2">
              {canReopen ? (
                <Button
                  ref={reopenBtnRef}
                  type="button"
                  size="sm"
                  variant="outline"
                  className={sfOutlineBtn}
                  disabled={busy}
                  onClick={() => setReopenOpen(true)}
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
                className={BREAK_GLASS_BTN}
                onClick={() => setBreakGlassOpen(true)}
                data-testid="open-break-glass"
              >
                <ShieldAlert className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                Break-glass
              </Button>
            </div>
          </div>
        </div>
      </section>

      <div className="space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {activeGrant ? (
          <BreakGlassBanner grant={activeGrant} onExpired={() => void onBreakGlassExpired()} />
        ) : null}

        {actionError ? <Alert variant="destructive">{actionError}</Alert> : null}

        <section
          aria-labelledby="admin-summary-heading"
          className="rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6"
        >
          <h2
            id="admin-summary-heading"
            className="mb-4 text-lg font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]"
          >
            Summary
          </h2>
          <div
            className="mb-4 grid gap-3 text-sm sm:grid-cols-2"
            data-testid="admin-case-summary"
          >
            <Field label="Full name" value={caseData.fullName} />
            <Field label="Date of birth" value={caseData.dateOfBirth} />
            <div className="sm:col-span-2">
              <Field label="Reason" value={caseData.reason} />
            </div>
          </div>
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

        <section
          aria-labelledby="admin-docs-heading"
          className="rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6"
        >
          <div className="mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5 text-[var(--sf-blue)]" aria-hidden />
            <h2
              id="admin-docs-heading"
              className="text-lg font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]"
            >
              Documents
            </h2>
          </div>
          <DocumentList documents={caseData.documents} canDownload={canDownload} />
          {!canDownload ? (
            <p className="mt-3 text-sm text-[var(--sf-muted)]">
              Download requires an active break-glass grant.
            </p>
          ) : null}
        </section>
      </div>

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

      <ReopenCaseDialog
        open={reopenOpen}
        caseId={caseId}
        onClose={() => setReopenOpen(false)}
        onConfirm={onReopen}
        returnFocusRef={reopenBtnRef}
      />
    </main>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[var(--sf-surface)]/70 px-3 py-2.5">
      <p className="mb-1 text-[0.6875rem] font-normal uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
        {label}
      </p>
      <p className="text-sm text-[var(--sf-ink)]">{value}</p>
    </div>
  );
}
