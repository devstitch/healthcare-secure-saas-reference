"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, listUsers } from "@/client/api";
import { sfOutlineBtn, sfPrimaryBtn, sfSelect } from "@/components/cases/case-form-styles";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { UserView } from "@/shared/types/dto";

type AssignCaseDialogProps = {
  open: boolean;
  caseId: string;
  onClose: () => void;
  onAssign: (assigneeId: string) => Promise<void>;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
};

/** Lists only active TEAM users from GET /admin/users. */
export function AssignCaseDialog({
  open,
  caseId,
  onClose,
  onAssign,
  returnFocusRef,
}: AssignCaseDialogProps) {
  const [teamUsers, setTeamUsers] = useState<UserView[]>([]);
  const [assigneeId, setAssigneeId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAssigneeId("");
    void listUsers()
      .then((res) => {
        if (cancelled) return;
        const activeTeam = res.items.filter((u) => u.role === "CLINICIAN" && u.isActive);
        setTeamUsers(activeTeam);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        void err;
        setError("Something went wrong");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  async function submit() {
    if (!assigneeId) {
      setError("Select a team member");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onAssign(assigneeId);
      onClose();
    } catch (err: unknown) {
      if (err instanceof ApiError) setError("Something went wrong");
      else setError("Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      title="Assign case"
      onClose={onClose}
      returnFocusRef={returnFocusRef}
    >
      <div className="space-y-4" data-testid="assign-dialog" data-case-id={caseId}>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        {loading ? (
          <p className="text-sm text-[var(--sf-muted)]">Loading team members…</p>
        ) : (
          <>
            <Label htmlFor="assignee" className="text-sm font-normal text-[var(--sf-ink)]">
              Active team members
            </Label>
            <div className="relative">
              <select
                id="assignee"
                className={cn(sfSelect, "w-full bg-white/90")}
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                data-testid="assignee-select"
              >
                <option value="">Select…</option>
                {teamUsers.map((u) => (
                  <option key={u.id} value={u.id} data-testid="assignee-option">
                    {u.email}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sf-muted)]"
                aria-hidden
              />
            </div>
            {teamUsers.length === 0 ? (
              <p className="text-sm text-[var(--sf-muted)]">No active team users available.</p>
            ) : null}
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className={cn(sfPrimaryBtn, "h-10 px-4 text-sm")}
            disabled={submitting || loading}
            onClick={() => void submit()}
          >
            {submitting ? "Assigning…" : "Assign"}
          </Button>
          <Button type="button" variant="outline" className={sfOutlineBtn} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
