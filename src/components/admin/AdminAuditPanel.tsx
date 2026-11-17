"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, listAudit, type Paginated } from "@/client/api";
import {
  auditHighlightLabel,
  isHighlightedAuditAction,
} from "@/components/admin/audit-highlight";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuditActionEnum } from "@/shared/schemas";
import type { AuditQueryInput } from "@/shared/schemas";
import type { AuditEventView } from "@/shared/types/dto";

const PAGE_SIZE = 20;
const ACTIONS = AuditActionEnum.options;

type Filters = {
  action: string;
  actorId: string;
  resourceId: string;
  outcome: string;
  from: string;
  to: string;
};

const emptyFilters: Filters = {
  action: "",
  actorId: "",
  resourceId: "",
  outcome: "",
  from: "",
  to: "",
};

export function buildAuditQuery(
  page: number,
  filters: Filters,
): AuditQueryInput {
  const q: AuditQueryInput = { page, size: PAGE_SIZE };
  if (filters.action) q.action = filters.action as AuditQueryInput["action"];
  if (filters.actorId.trim()) q.actorId = filters.actorId.trim();
  if (filters.resourceId.trim()) q.resourceId = filters.resourceId.trim();
  if (filters.outcome === "ALLOW" || filters.outcome === "DENY") {
    q.outcome = filters.outcome;
  }
  if (filters.from.trim()) q.from = toIsoOrRaw(filters.from.trim());
  if (filters.to.trim()) q.to = toIsoOrRaw(filters.to.trim());
  return q;
}

function toIsoOrRaw(value: string): string {
  // datetime-local has no zone — send as UTC wall time for stable API filters.
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    return `${value}:00.000Z`;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) {
    return `${value}.000Z`;
  }
  return value;
}

export function AdminAuditPanel({
  initialData,
}: {
  initialData?: Paginated<AuditEventView>;
}) {
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [data, setData] = useState<Paginated<AuditEventView> | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<ApiError | null>(null);
  const seededRef = useRef(Boolean(initialData));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAudit(buildAuditQuery(page, applied));
      setData(res);
    } catch (err: unknown) {
      if (err instanceof ApiError) setError(err);
      else setError(new ApiError(500, "INTERNAL", "Something went wrong", "unknown"));
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    if (seededRef.current) {
      seededRef.current = false;
      return;
    }
    void load();
  }, [load]);

  function applyFilters() {
    setPage(1);
    setApplied({ ...draft });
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

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;

  return (
    <div className="space-y-4" data-testid="admin-audit-panel">
      <form
        className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2 lg:grid-cols-3"
        data-testid="audit-filters"
        onSubmit={(e) => {
          e.preventDefault();
          applyFilters();
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="audit-action">Action</Label>
          <select
            id="audit-action"
            className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
            value={draft.action}
            onChange={(e) => setDraft((f) => ({ ...f, action: e.target.value }))}
            data-testid="filter-action"
          >
            <option value="">All</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="audit-actor">Actor ID</Label>
          <Input
            id="audit-actor"
            value={draft.actorId}
            onChange={(e) => setDraft((f) => ({ ...f, actorId: e.target.value }))}
            data-testid="filter-actor"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="audit-resource">Resource ID</Label>
          <Input
            id="audit-resource"
            value={draft.resourceId}
            onChange={(e) => setDraft((f) => ({ ...f, resourceId: e.target.value }))}
            data-testid="filter-resource"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="audit-outcome">Outcome</Label>
          <select
            id="audit-outcome"
            className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
            value={draft.outcome}
            onChange={(e) => setDraft((f) => ({ ...f, outcome: e.target.value }))}
            data-testid="filter-outcome"
          >
            <option value="">All</option>
            <option value="ALLOW">ALLOW</option>
            <option value="DENY">DENY</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="audit-from">From</Label>
          <Input
            id="audit-from"
            type="datetime-local"
            value={draft.from}
            onChange={(e) => setDraft((f) => ({ ...f, from: e.target.value }))}
            data-testid="filter-from"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="audit-to">To</Label>
          <Input
            id="audit-to"
            type="datetime-local"
            value={draft.to}
            onChange={(e) => setDraft((f) => ({ ...f, to: e.target.value }))}
            data-testid="filter-to"
          />
        </div>
        <div className="flex items-end">
          <Button type="submit" data-testid="apply-filters">
            Apply filters
          </Button>
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-muted-foreground" role="status">
          Loading…
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40">
                <tr>
                  <th className="px-3 py-2 font-medium">When</th>
                  <th className="px-3 py-2 font-medium">Action</th>
                  <th className="px-3 py-2 font-medium">Actor</th>
                  <th className="px-3 py-2 font-medium">Resource</th>
                  <th className="px-3 py-2 font-medium">Outcome</th>
                  <th className="px-3 py-2 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody>
                {(data?.items ?? []).map((row) => {
                  const highlight = isHighlightedAuditAction(row.action);
                  const label = auditHighlightLabel(row.action);
                  return (
                    <tr
                      key={row.id}
                      className={`border-b border-border last:border-0 ${
                        highlight ? "bg-destructive/10" : ""
                      }`}
                      data-testid="audit-row"
                      data-highlighted={highlight ? "true" : "false"}
                      aria-label={label ?? undefined}
                    >
                      <td className="px-3 py-2 whitespace-nowrap">{formatWhen(row.at)}</td>
                      <td className="px-3 py-2 font-mono text-xs">{row.action}</td>
                      <td className="px-3 py-2 font-mono text-xs">
                        {row.actorId ?? "—"}
                        {row.actorRole ? ` (${row.actorRole})` : ""}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">
                        {row.resourceType}
                        {row.resourceId ? `:${row.resourceId}` : ""}
                      </td>
                      <td className="px-3 py-2">{row.outcome}</td>
                      <td className="px-3 py-2">{row.reason ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <nav className="flex items-center justify-between gap-4" aria-label="Pagination">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <p className="text-sm text-muted-foreground" data-testid="audit-page">
              Page {page} of {totalPages}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </nav>
        </>
      )}
    </div>
  );
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}
