"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  assignCase,
  getCase,
  listCases,
  transitionCase,
  type CaseView,
} from "@/client/api";
import { AssignCaseDialog } from "@/components/admin/AssignCaseDialog";
import {
  BreakGlassBanner,
} from "@/components/admin/BreakGlassBanner";
import {
  BreakGlassDialog,
  type BreakGlassStarted,
} from "@/components/admin/BreakGlassDialog";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { DocumentList } from "@/components/cases/DocumentList";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { AdminCaseView } from "@/shared/types/dto";

function asAdminCase(c: CaseView): AdminCaseView | null {
  if (!c || typeof c !== "object") return null;
  if (!("ownerId" in c)) return null;
  return c as AdminCaseView;
}

export function AdminCasesPanel() {
  const [items, setItems] = useState<AdminCaseView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [assignCaseId, setAssignCaseId] = useState<string | null>(null);
  const [breakGlassCaseId, setBreakGlassCaseId] = useState<string | null>(null);
  const [activeGrant, setActiveGrant] = useState<BreakGlassStarted | null>(null);
  const assignBtnRef = useRef<HTMLButtonElement>(null);
  const breakGlassBtnRef = useRef<HTMLButtonElement>(null);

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
    void load();
  }, [load]);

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
    <div className="space-y-4" data-testid="admin-cases-panel">
      {actionError ? <Alert variant="destructive">{actionError}</Alert> : null}

      {activeGrant ? (
        <BreakGlassBanner grant={activeGrant} onExpired={(id) => void onBreakGlassExpired(id)} />
      ) : null}

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No cases.</p>
      ) : (
        <ul className="space-y-4">
          {items.map((c) => (
            <li
              key={c.id}
              className="space-y-3 rounded-lg border border-border p-4"
              data-testid="admin-case-row"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{c.fullName}</p>
                    <CaseStatusBadge status={c.status} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    National ID: {c.nationalId} ·{" "}
                    {"city" in c.address
                      ? `${c.address.city}, ${c.address.country}`
                      : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Assigned: {c.assignedToId ?? "Unassigned"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {c.allowedActions.includes("assign") ? (
                    <Button
                      ref={assignBtnRef}
                      type="button"
                      size="sm"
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
                      variant="secondary"
                      onClick={() => void onCloseCase(c.id)}
                      data-testid="close-case"
                    >
                      Close
                    </Button>
                  ) : null}
                  <Button
                    ref={breakGlassBtnRef}
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setBreakGlassCaseId(c.id)}
                    data-testid="open-break-glass"
                  >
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
        onStarted={(grant) => setActiveGrant(grant)}
        returnFocusRef={breakGlassBtnRef}
      />
    </div>
  );
}
