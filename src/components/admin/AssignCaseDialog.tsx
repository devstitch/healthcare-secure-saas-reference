"use client";

import { useEffect, useState } from "react";
import { ApiError, listUsers } from "@/client/api";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/label";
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
        const activeTeam = res.items.filter((u) => u.role === "TEAM" && u.isActive);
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
      <div className="space-y-3" data-testid="assign-dialog" data-case-id={caseId}>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading team members…</p>
        ) : (
          <>
            <Label htmlFor="assignee">Active team members</Label>
            <select
              id="assignee"
              className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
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
            {teamUsers.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active team users available.</p>
            ) : null}
          </>
        )}
        <div className="flex gap-2">
          <Button type="button" disabled={submitting || loading} onClick={() => void submit()}>
            {submitting ? "Assigning…" : "Assign"}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
