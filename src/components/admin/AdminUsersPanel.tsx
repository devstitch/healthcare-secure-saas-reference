"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, listUsers, updateUser } from "@/client/api";
import { useSession } from "@/components/providers/SessionProvider";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/label";
import type { UserView } from "@/shared/types/dto";

const ROLES = ["CUSTOMER", "TEAM", "ADMIN"] as const;

export function AdminUsersPanel({ initialItems }: { initialItems?: UserView[] }) {
  const { user: me } = useSession();
  const [items, setItems] = useState<UserView[]>(initialItems ?? []);
  const [loading, setLoading] = useState(!initialItems);
  const [error, setError] = useState<ApiError | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingDeactivate, setPendingDeactivate] = useState<UserView | null>(null);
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

  async function onRoleChange(target: UserView, role: UserView["role"]) {
    if (!me || target.id === me.id) return;
    setActionError(null);
    setBusyId(target.id);
    try {
      const updated = await updateUser(target.id, { role });
      setItems((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch {
      setActionError("Something went wrong");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDeactivate() {
    if (!pendingDeactivate || !me || pendingDeactivate.id === me.id) return;
    setActionError(null);
    setBusyId(pendingDeactivate.id);
    try {
      await updateUser(pendingDeactivate.id, { isActive: false });
      setPendingDeactivate(null);
      await load();
    } catch {
      setActionError("Something went wrong");
    } finally {
      setBusyId(null);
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

  if (error) {
    return (
      <p className="text-sm text-destructive" role="alert">
        Something went wrong
      </p>
    );
  }

  return (
    <div className="space-y-4" data-testid="admin-users-panel">
      {actionError ? <Alert variant="destructive">{actionError}</Alert> : null}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40">
            <tr>
              <th className="px-3 py-2 font-medium">Email</th>
              <th className="px-3 py-2 font-medium">Role</th>
              <th className="px-3 py-2 font-medium">Active</th>
              <th className="px-3 py-2 font-medium">Last login</th>
              <th className="px-3 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((u) => {
              const isSelf = me?.id === u.id;
              return (
                <tr
                  key={u.id}
                  className="border-b border-border last:border-0"
                  data-testid={isSelf ? "user-row-self" : "user-row"}
                  data-user-id={u.id}
                >
                  <td className="px-3 py-2">{u.email}</td>
                  <td className="px-3 py-2">
                    <Label htmlFor={`role-${u.id}`} className="sr-only">
                      Role for {u.email}
                    </Label>
                    <select
                      id={`role-${u.id}`}
                      className="h-9 rounded-md border border-input bg-background px-2"
                      value={u.role}
                      disabled={isSelf || busyId === u.id}
                      data-testid={isSelf ? "role-select-self" : "role-select"}
                      onChange={(e) =>
                        void onRoleChange(u, e.target.value as UserView["role"])
                      }
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">{u.isActive ? "Yes" : "No"}</td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {u.lastLoginAt ? formatWhen(u.lastLoginAt) : "—"}
                  </td>
                  <td className="px-3 py-2">
                    <Button
                      ref={isSelf ? undefined : deactivateBtnRef}
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isSelf || !u.isActive || busyId === u.id}
                      data-testid={isSelf ? "deactivate-self" : "deactivate-user"}
                      onClick={() => setPendingDeactivate(u)}
                    >
                      Deactivate
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Dialog
        open={!!pendingDeactivate}
        title="Deactivate user?"
        onClose={() => setPendingDeactivate(null)}
        returnFocusRef={deactivateBtnRef}
      >
        <p className="mb-4 text-sm">
          Deactivate {pendingDeactivate?.email}? They will lose access immediately.
        </p>
        <div className="flex gap-2">
          <Button type="button" onClick={() => void confirmDeactivate()}>
            Confirm deactivate
          </Button>
          <Button type="button" variant="outline" onClick={() => setPendingDeactivate(null)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}
