"use client";

import { ChevronDown, Users } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, listUsers, resetUserMfa, updateUser } from "@/client/api";
import { StepUpDialog } from "@/components/auth/StepUpDialog";
import {
  sfOutlineBtn,
  sfPrimaryBtn,
  sfSelect,
} from "@/lib/sf-form-styles";
import { useSession } from "@/components/providers/SessionProvider";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { UserView } from "@/shared/types/dto";

const ROLES = ["FRONT_DESK", "CLINICIAN", "ADMIN", "PRIVACY_OFFICER"] as const;
type WorkforceRole = (typeof ROLES)[number];

type PendingStepUp =
  | { kind: "role"; target: UserView; role: WorkforceRole }
  | { kind: "deactivate"; target: UserView }
  | { kind: "mfa-reset"; target: UserView };

export function AdminUsersPanel({ initialItems }: { initialItems?: UserView[] }) {
  const { user: me } = useSession();
  const [items, setItems] = useState<UserView[]>(initialItems ?? []);
  const [loading, setLoading] = useState(!initialItems);
  const [error, setError] = useState<ApiError | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingDeactivate, setPendingDeactivate] = useState<UserView | null>(null);
  const [pendingStepUp, setPendingStepUp] = useState<PendingStepUp | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const deactivateBtnRef = useRef<HTMLButtonElement>(null);
  const seededRef = useRef(Boolean(initialItems));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listUsers();
      setItems(res.items);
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

  async function applyRoleChange(target: UserView, role: WorkforceRole) {
    const updated = await updateUser(target.id, { role });
    setItems((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
  }

  async function applyDeactivate(target: UserView) {
    await updateUser(target.id, { isActive: false });
    setPendingDeactivate(null);
    await load();
  }

  async function applyMfaReset(target: UserView) {
    await resetUserMfa(target.id);
    setItems((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, mfaEnabled: false } : u)),
    );
  }

  async function onMfaReset(target: UserView) {
    if (!me || target.id === me.id) return;
    setActionError(null);
    setBusyId(target.id);
    try {
      await applyMfaReset(target);
    } catch (err) {
      if (err instanceof ApiError && err.code === "STEP_UP_REQUIRED") {
        setPendingStepUp({ kind: "mfa-reset", target });
      } else {
        setActionError("Something went wrong");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function onRoleChange(target: UserView, role: WorkforceRole) {
    if (!me || target.id === me.id || role === target.role) return;
    setActionError(null);
    setBusyId(target.id);
    try {
      await applyRoleChange(target, role);
    } catch (err) {
      if (err instanceof ApiError && err.code === "STEP_UP_REQUIRED") {
        setPendingStepUp({ kind: "role", target, role });
      } else {
        setActionError("Something went wrong");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDeactivate() {
    if (!pendingDeactivate || !me || pendingDeactivate.id === me.id) return;
    setActionError(null);
    setBusyId(pendingDeactivate.id);
    try {
      await applyDeactivate(pendingDeactivate);
    } catch (err) {
      if (err instanceof ApiError && err.code === "STEP_UP_REQUIRED") {
        setPendingStepUp({ kind: "deactivate", target: pendingDeactivate });
      } else {
        setActionError("Something went wrong");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function onStepUpSuccess() {
    const pending = pendingStepUp;
    setPendingStepUp(null);
    if (!pending) return;
    setBusyId(pending.target.id);
    setActionError(null);
    try {
      if (pending.kind === "role") {
        await applyRoleChange(pending.target, pending.role);
      } else if (pending.kind === "deactivate") {
        await applyDeactivate(pending.target);
      } else {
        await applyMfaReset(pending.target);
      }
    } catch {
      setActionError("Something went wrong");
    } finally {
      setBusyId(null);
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

  if (error) {
    return (
      <p className="px-6 py-10 text-sm text-destructive" role="alert">
        Something went wrong
      </p>
    );
  }

  const activeCount = items.filter((u) => u.isActive).length;

  return (
    <div className="pb-16 text-[var(--sf-ink)]" data-testid="admin-users-panel">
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
              {activeCount} active · {items.length} total
            </span>
          </div>
          <h1 className="text-[clamp(1.75rem,3vw,2.25rem)] font-semibold tracking-tight text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]">
            Users
          </h1>
          <p className="text-sm leading-relaxed text-[var(--sf-muted)] sm:text-base">
            Change roles and deactivate accounts. You cannot change or deactivate your own
            account — those controls stay disabled.
          </p>
        </div>
      </section>

      <div className="mt-6 space-y-4 px-4 sm:px-6 lg:px-8">
        {actionError ? <Alert variant="destructive">{actionError}</Alert> : null}

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--sf-border)] bg-white p-10 text-center shadow-[0_1px_2px_rgba(12,95,252,0.04)]">
            <Users className="mx-auto mb-3 h-8 w-8 text-[var(--sf-blue)]" aria-hidden />
            <p className="text-[var(--sf-muted)]">No users.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[var(--sf-border)] bg-white shadow-[0_1px_2px_rgba(12,95,252,0.04)]">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-[var(--sf-border)] bg-[var(--sf-surface)]/80">
                <tr>
                  <th className="px-4 py-3 text-[0.6875rem] font-normal uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
                    Email
                  </th>
                  <th className="px-4 py-3 text-[0.6875rem] font-normal uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
                    Role
                  </th>
                  <th className="px-4 py-3 text-[0.6875rem] font-normal uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
                    Active
                  </th>
                  <th className="px-4 py-3 text-[0.6875rem] font-normal uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
                    MFA
                  </th>
                  <th className="px-4 py-3 text-[0.6875rem] font-normal uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
                    Last login
                  </th>
                  <th className="px-4 py-3 text-[0.6875rem] font-normal uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((u) => {
                  const isSelf = me?.id === u.id;
                  return (
                    <tr
                      key={u.id}
                      className="border-b border-[var(--sf-border)] last:border-0 hover:bg-[var(--sf-surface)]/40"
                      data-testid={isSelf ? "user-row-self" : "user-row"}
                      data-user-id={u.id}
                    >
                      <td className="px-4 py-3 font-normal text-[var(--sf-ink)]">{u.email}</td>
                      <td className="px-4 py-3">
                        {isSelf ? (
                          <span
                            className="inline-flex h-9 items-center text-sm font-normal text-[var(--sf-ink)] [font-family:var(--font-home-mono),ui-monospace,monospace]"
                            data-testid="role-select-self"
                            aria-label={`Your role: ${u.role} (cannot change)`}
                          >
                            {u.role}
                          </span>
                        ) : (
                          <div className="relative inline-block min-w-[8.5rem]">
                            <Label htmlFor={`role-${u.id}`} className="sr-only">
                              Role for {u.email}
                            </Label>
                            <select
                              id={`role-${u.id}`}
                              className={cn(sfSelect, "h-9 w-full")}
                              value={u.role}
                              disabled={busyId === u.id}
                              data-testid="role-select"
                              onChange={(e) =>
                                void onRoleChange(u, e.target.value as WorkforceRole)
                              }
                            >
                              {ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sf-muted)]"
                              aria-hidden
                            />
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-0.5 text-xs font-normal ring-1",
                            u.isActive
                              ? "bg-[color-mix(in_srgb,var(--sf-blue)_8%,white)] text-[var(--sf-blue)] ring-[color-mix(in_srgb,var(--sf-blue)_20%,transparent)]"
                              : "bg-[var(--sf-surface)] text-[var(--sf-muted)] ring-[var(--sf-border)]",
                          )}
                        >
                          {u.isActive ? "Yes" : "No"}
                        </span>
                      </td>
                      <td className="px-4 py-3" data-testid="mfa-status">
                        {u.mfaEnabled ? "Enrolled" : "Not enrolled"}
                      </td>
                      <td className="px-4 py-3 text-[var(--sf-muted)]">
                        {u.lastLoginAt ? formatWhen(u.lastLoginAt) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="rounded-[4px] border-[var(--sf-border)] text-[#5C6777] hover:bg-[var(--sf-surface)]"
                            disabled={isSelf || busyId === u.id || !u.mfaEnabled}
                            data-testid={isSelf ? "mfa-reset-self" : "mfa-reset"}
                            onClick={() => void onMfaReset(u)}
                          >
                            Reset MFA
                          </Button>
                          <Button
                            ref={isSelf ? undefined : deactivateBtnRef}
                            type="button"
                            size="sm"
                            variant="outline"
                            className="rounded-[4px] border-[var(--sf-border)] text-[#5C6777] hover:bg-[var(--sf-surface)]"
                            disabled={isSelf || !u.isActive || busyId === u.id}
                            data-testid={isSelf ? "deactivate-self" : "deactivate-user"}
                            onClick={() => setPendingDeactivate(u)}
                          >
                            Deactivate
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog
        open={!!pendingDeactivate && !pendingStepUp}
        title="Deactivate user?"
        onClose={() => setPendingDeactivate(null)}
        returnFocusRef={deactivateBtnRef}
      >
        <p className="mb-4 text-sm text-[var(--sf-muted)]">
          Deactivate this account? They will lose access immediately.
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            className={cn(sfPrimaryBtn, "h-10 px-4 text-sm")}
            onClick={() => void confirmDeactivate()}
          >
            Confirm deactivate
          </Button>
          <Button
            type="button"
            variant="outline"
            className={sfOutlineBtn}
            onClick={() => setPendingDeactivate(null)}
          >
            Cancel
          </Button>
        </div>
      </Dialog>

      <StepUpDialog
        open={!!pendingStepUp}
        onClose={() => setPendingStepUp(null)}
        onSuccess={() => onStepUpSuccess()}
      />
    </div>
  );
}

/** Fixed locale + UTC so SSR and client render the same string (no hydration mismatch). */
function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(d);
}
