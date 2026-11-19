"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderOpen, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  assignCase,
  getCase,
  listCases,
  listUsers,
  transitionCase,
  type CaseView,
  type Paginated,
} from "@/client/api";
import { AssignCaseDialog } from "@/components/admin/AssignCaseDialog";
import { BreakGlassBanner } from "@/components/admin/BreakGlassBanner";
import {
  BreakGlassDialog,
  type BreakGlassStarted,
} from "@/components/admin/BreakGlassDialog";
import { ReopenCaseDialog } from "@/components/admin/ReopenCaseDialog";
import { sfOutlineBtn, sfPrimaryBtn } from "@/components/cases/case-form-styles";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { DocumentList } from "@/components/cases/DocumentList";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AdminCaseView, UserView } from "@/shared/types/dto";

/** Break-glass button: darker orange for ≥4.5:1 contrast on white (F-27). */
const BREAK_GLASS_BTN =
  "rounded-[4px] border-[#9a3412]/45 text-[#9a3412] hover:bg-[#fff7f0]";

function asAdminCase(c: CaseView): AdminCaseView | null {
  if (!c || typeof c !== "object") return null;
  if (!("ownerId" in c)) return null;
  return c as AdminCaseView;
}

function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}…` : id;
}

export function AdminCasesPanel({
  initialData,
}: {
  initialData?: Paginated<CaseView>;
}) {
  const [items, setItems] = useState<AdminCaseView[]>(() =>
    (initialData?.items ?? [])
      .map(asAdminCase)
      .filter((c): c is AdminCaseView => c !== null),
  );
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<ApiError | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [assignCaseId, setAssignCaseId] = useState<string | null>(null);
  const [breakGlassCaseId, setBreakGlassCaseId] = useState<string | null>(null);
  const [reopenCaseId, setReopenCaseId] = useState<string | null>(null);
  const [activeGrant, setActiveGrant] = useState<BreakGlassStarted | null>(null);
  const [users, setUsers] = useState<UserView[]>([]);
  const assignBtnRef = useRef<HTMLButtonElement>(null);
  const breakGlassBtnRef = useRef<HTMLButtonElement>(null);
  const reopenBtnRef = useRef<HTMLButtonElement>(null);
  const seededRef = useRef(Boolean(initialData));
  const router = useRouter();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listCases({ page: 1, size: 50 });
      setItems(res.items.map(asAdminCase).filter((c): c is AdminCaseView => c !== null));
    } catch (err: unknown) {
      if (err instanceof ApiError) setError(err);
      else setError(new ApiError(500, "INTERNAL", "Something went wrong", "unknown"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (seededRef.current) {
      seededRef.current = false;
      return;
    }
    void load();
  }, [load]);

  useEffect(() => {
    void listUsers()
      .then((res) => setUsers(res.items))
      .catch(() => {
        /* assignee labels are best-effort */
      });
  }, []);

  async function onAssign(assigneeId: string) {
    if (!assignCaseId) return;
    setActionError(null);
    try {
      await assignCase(assignCaseId, { assigneeId });
      await load();
    } catch {
      setActionError("Something went wrong");
      throw new Error("assign_failed");
    }
  }

  async function onCloseCase(caseId: string) {
    setActionError(null);
    try {
      await transitionCase(caseId, { to: "CLOSED" });
      await load();
    } catch {
      setActionError("Something went wrong");
    }
  }

  async function onReopenCase(reason: string) {
    if (!reopenCaseId) return;
    setActionError(null);
    try {
      await transitionCase(reopenCaseId, { to: "IN_REVIEW", reason });
      await load();
    } catch {
      setActionError("Something went wrong");
      throw new Error("reopen_failed");
    }
  }

  function assigneeLabel(assignedToId: string | null): string {
    if (!assignedToId) return "Unassigned";
    return users.find((u) => u.id === assignedToId)?.email ?? "Assigned";
  }

  const onBreakGlassExpired = useCallback(
    async (caseId: string) => {
      setActiveGrant(null);
      try {
        const refreshed = await getCase(caseId);
        const admin = asAdminCase(refreshed);
        if (admin) {
          setItems((prev) => prev.map((c) => (c.id === caseId ? admin : c)));
        } else {
          await load();
        }
      } catch {
        await load();
      }
    },
    [load],
  );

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

  if (error) {
    return (
      <p className="px-6 py-10 text-sm text-destructive" role="alert">
        Something went wrong
      </p>
    );
  }

  return (
    <div className="pb-16 text-[var(--sf-ink)]" data-testid="admin-cases-panel">
      <section className="relative overflow-hidden border-b border-[var(--sf-border)] bg-[var(--sf-surface)] px-4 py-8 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,rgba(21,185,254,0.16),transparent_50%),radial-gradient(ellipse_at_10%_40%,rgba(12,95,252,0.1),transparent_45%)]"
          aria-hidden
        />
        <div className="relative max-w-2xl space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--sf-border)] bg-white px-3 py-1 text-[0.6875rem] font-normal text-[var(--sf-ink)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--sf-blue)]" aria-hidden />
              Admin console
            </span>
            <span className="text-xs text-[var(--sf-muted)]">
              Assign · close · break-glass
            </span>
          </div>
          <h1 className="text-[clamp(1.75rem,3vw,2.25rem)] font-semibold tracking-tight text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]">
            Cases
          </h1>
          <p className="text-sm leading-relaxed text-[var(--sf-muted)] sm:text-base">
            Manage all cases across the platform. Assignment, close/reopen, and break-glass
            follow server policy — never client-side role checks.
          </p>
        </div>
      </section>

      <div className="mt-6 space-y-4 px-4 sm:px-6 lg:px-8">
        {actionError ? <Alert variant="destructive">{actionError}</Alert> : null}

        {activeGrant ? (
          <BreakGlassBanner grant={activeGrant} onExpired={(id) => void onBreakGlassExpired(id)} />
        ) : null}

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--sf-border)] bg-white p-10 text-center shadow-[0_1px_2px_rgba(12,95,252,0.04)]">
            <FolderOpen className="mx-auto mb-3 h-8 w-8 text-[var(--sf-blue)]" aria-hidden />
            <p className="text-[var(--sf-muted)]">No cases.</p>
          </div>
        ) : (
          <ul className="space-y-4">
            {items.map((c) => (
              <li
                key={c.id}
                className="space-y-4 rounded-2xl border border-[var(--sf-border)] bg-white p-4 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-5"
                data-testid="admin-case-row"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/cases/${c.id}`}
                        className="truncate text-base font-semibold tracking-tight text-[var(--sf-ink)] hover:text-[var(--sf-blue)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)] [font-family:var(--font-home-display),system-ui,sans-serif]"
                      >
                        {c.fullName}
                      </Link>
                      <CaseStatusBadge status={c.status} />
                    </div>
                    <p className="font-mono text-xs text-[var(--sf-muted)]">{shortId(c.id)}</p>
                    <p className="text-sm text-[var(--sf-muted)]">
                      National ID:{" "}
                      <span className="font-mono text-[var(--sf-ink)]">{c.nationalId}</span>
                      {" · "}
                      {"city" in c.address
                        ? `${c.address.city}, ${c.address.country}`
                        : "—"}
                    </p>
                    <p className="text-xs text-[var(--sf-muted)]">
                      Assigned:{" "}
                      <span className="text-[var(--sf-ink)]">{assigneeLabel(c.assignedToId)}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline" className={sfOutlineBtn}>
                      <Link href={`/admin/cases/${c.id}`}>Open</Link>
                    </Button>
                    {c.allowedActions.includes("assign") ? (
                      <Button
                        ref={assignBtnRef}
                        type="button"
                        size="sm"
                        className={cn(sfPrimaryBtn, "h-9 px-3 text-sm")}
                        onClick={() => setAssignCaseId(c.id)}
                        data-testid="open-assign"
                      >
                        Assign
                      </Button>
                    ) : null}
                    {c.allowedActions.includes("close") ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="rounded-[4px] border-[var(--sf-border)] text-[#5C6777] hover:bg-[var(--sf-surface)]"
                        onClick={() => void onCloseCase(c.id)}
                        data-testid="close-case"
                      >
                        Close
                      </Button>
                    ) : null}
                    {c.allowedActions.includes("transition:IN_REVIEW") ? (
                      <Button
                        ref={reopenBtnRef}
                        type="button"
                        size="sm"
                        variant="outline"
                        className={sfOutlineBtn}
                        onClick={() => setReopenCaseId(c.id)}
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
                      onClick={() => setBreakGlassCaseId(c.id)}
                      data-testid="open-break-glass"
                    >
                      <ShieldAlert className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                      Break-glass
                    </Button>
                  </div>
                </div>
                <DocumentList
                  documents={c.documents}
                  canDownload={c.allowedActions.includes("download")}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <AssignCaseDialog
        open={!!assignCaseId}
        caseId={assignCaseId ?? ""}
        onClose={() => setAssignCaseId(null)}
        onAssign={onAssign}
        returnFocusRef={assignBtnRef}
      />

      <BreakGlassDialog
        open={!!breakGlassCaseId}
        caseId={breakGlassCaseId ?? ""}
        onClose={() => setBreakGlassCaseId(null)}
        onStarted={(grant) => {
          setActiveGrant(grant);
          router.push(`/admin/cases/${grant.caseId}`);
        }}
        returnFocusRef={breakGlassBtnRef}
      />

      <ReopenCaseDialog
        open={!!reopenCaseId}
        caseId={reopenCaseId ?? ""}
        onClose={() => setReopenCaseId(null)}
        onConfirm={onReopenCase}
        returnFocusRef={reopenBtnRef}
      />
    </div>
  );
}
