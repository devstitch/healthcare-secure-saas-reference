"use client";

import { ChevronDown, Filter, ScrollText, ShieldAlert } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ApiError, listAudit, type Paginated } from "@/client/api";
import {
  auditHighlightLabel,
  isHighlightedAuditAction,
} from "@/components/admin/audit-highlight";
import { isResourceUnavailable, ResourceNotFound } from "@/components/errors/ResourceNotFound";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AuditActionEnum } from "@/shared/schemas";
import type { AuditQueryInput } from "@/shared/schemas";
import type { AuditEventView } from "@/shared/types/dto";
import {
  ADMIN_SECURITY_AUDIT_ACTIONS,
  isAdminSecurityAuditAction,
} from "@/lib/admin-security-audit";

const PAGE_SIZE = 6;
const ALL_ACTIONS = AuditActionEnum.options;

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

const fieldClass =
  "h-10 w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] px-3 text-sm text-[var(--sf-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]";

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

function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}…` : id;
}

export function AdminAuditPanel({
  initialData,
  /** When true, only security events — no PHI access (H28). */
  securityOnly = false,
}: {
  initialData?: Paginated<AuditEventView>;
  securityOnly?: boolean;
}) {
  const ACTIONS = securityOnly
    ? (ADMIN_SECURITY_AUDIT_ACTIONS as readonly string[])
    : ALL_ACTIONS;

  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [data, setData] = useState<Paginated<AuditEventView> | null>(() => {
    if (!initialData) return null;
    if (!securityOnly) return initialData;
    return {
      ...initialData,
      items: initialData.items.filter((i) => isAdminSecurityAuditAction(i.action)),
    };
  });
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<ApiError | null>(null);
  const seededRef = useRef(Boolean(initialData));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAudit(buildAuditQuery(page, applied));
      if (securityOnly) {
        setData({
          ...res,
          items: res.items.filter((i) => isAdminSecurityAuditAction(i.action)),
        });
      } else {
        setData(res);
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) setError(err);
      else setError(new ApiError(500, "INTERNAL", "Something went wrong", "unknown"));
    } finally {
      setLoading(false);
    }
  }, [applied, page, securityOnly]);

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

  function clearFilters() {
    setDraft(emptyFilters);
    setPage(1);
    setApplied(emptyFilters);
  }

  const stats = useMemo(() => {
    const items = data?.items ?? [];
    return {
      shown: items.length,
      denied: items.filter((r) => r.outcome === "DENY" || r.action === "ACCESS_DENIED").length,
      breakGlass: items.filter((r) => r.action.startsWith("BREAK_GLASS_")).length,
      allow: items.filter((r) => r.outcome === "ALLOW").length,
    };
  }, [data?.items]);

  if (error && isResourceUnavailable(error)) {
    return <ResourceNotFound error={error} />;
  }

  if (error) {
    return (
      <p className="px-6 py-10 text-sm text-destructive" role="alert">
        Something went wrong
      </p>
    );
  }

  const pageSize = data?.size ?? PAGE_SIZE;
  const total = typeof data?.total === "number" ? data.total : 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const items = data?.items ?? [];
  const showPagination = totalPages > 1;
  const filtersActive = Object.values(applied).some(Boolean);

  return (
    <div className="pb-16 text-[var(--sf-ink)]" data-testid="admin-audit-panel">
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
              Append-only · filterable · highlighted denies
            </span>
          </div>
          <h1 className="text-[clamp(1.75rem,3vw,2.25rem)] font-semibold tracking-tight text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]">
            {securityOnly ? "Security events" : "Audit log"}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--sf-muted)] sm:text-base">
            {securityOnly
              ? "Logins, MFA, role changes, and access administration. PHI access events are for the privacy officer — they are not shown here."
              : "Review security-relevant events across users and access administration. Denied access rows are emphasized for faster triage."}
          </p>
        </div>
      </section>

      <div className="relative z-10 -mt-5 grid grid-cols-1 gap-3 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <StatCard
          label="On this page"
          value={String(stats.shown)}
          hint={loading ? "Loading…" : `Page ${page} of ${totalPages}`}
          icon={ScrollText}
          tone="primary"
        />
        <StatCard
          label="Allowed"
          value={String(stats.allow)}
          hint="ALLOW outcomes"
          icon={Filter}
          tone="blue"
        />
        <StatCard
          label="Denied"
          value={String(stats.denied)}
          hint="DENY / ACCESS_DENIED"
          icon={ShieldAlert}
          tone="amber"
        />
        <StatCard
          label="Break-glass"
          value={String(stats.breakGlass)}
          hint="Elevated access events"
          icon={ShieldAlert}
          tone="muted"
        />
      </div>

      <div className="mt-6 px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[var(--sf-border)] bg-white p-4 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6">
          <form
            className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            data-testid="audit-filters"
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters();
            }}
          >
            <FilterField label="Action" htmlFor="audit-action">
              <div className="relative">
                <select
                  id="audit-action"
                  className={cn(fieldClass, "appearance-none pr-9")}
                  value={draft.action}
                  onChange={(e) => setDraft((f) => ({ ...f, action: e.target.value }))}
                  data-testid="filter-action"
                >
                  <option value="">All actions</option>
                  {ACTIONS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sf-muted)]"
                  aria-hidden
                />
              </div>
            </FilterField>

            <FilterField label="Actor ID" htmlFor="audit-actor">
              <input
                id="audit-actor"
                className={fieldClass}
                value={draft.actorId}
                onChange={(e) => setDraft((f) => ({ ...f, actorId: e.target.value }))}
                placeholder="User UUID…"
                data-testid="filter-actor"
              />
            </FilterField>

            <FilterField label="Resource ID" htmlFor="audit-resource">
              <input
                id="audit-resource"
                className={fieldClass}
                value={draft.resourceId}
                onChange={(e) => setDraft((f) => ({ ...f, resourceId: e.target.value }))}
                placeholder="Case or resource UUID…"
                data-testid="filter-resource"
              />
            </FilterField>

            <FilterField label="Outcome" htmlFor="audit-outcome">
              <div className="relative">
                <select
                  id="audit-outcome"
                  className={cn(fieldClass, "appearance-none pr-9")}
                  value={draft.outcome}
                  onChange={(e) => setDraft((f) => ({ ...f, outcome: e.target.value }))}
                  data-testid="filter-outcome"
                >
                  <option value="">All outcomes</option>
                  <option value="ALLOW">ALLOW</option>
                  <option value="DENY">DENY</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sf-muted)]"
                  aria-hidden
                />
              </div>
            </FilterField>

            <FilterField label="From" htmlFor="audit-from">
              <input
                id="audit-from"
                type="datetime-local"
                className={fieldClass}
                value={draft.from}
                onChange={(e) => setDraft((f) => ({ ...f, from: e.target.value }))}
                data-testid="filter-from"
              />
            </FilterField>

            <FilterField label="To" htmlFor="audit-to">
              <input
                id="audit-to"
                type="datetime-local"
                className={fieldClass}
                value={draft.to}
                onChange={(e) => setDraft((f) => ({ ...f, to: e.target.value }))}
                data-testid="filter-to"
              />
            </FilterField>

            <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-3">
              <Button
                type="submit"
                data-testid="apply-filters"
                className="h-10 rounded-[4px] bg-[linear-gradient(90deg,#0c5ffc_0%,#0c5ffc_60%,#15b9fe_100%)] px-5 text-white shadow-[0_4px_12px_-2px_rgba(12,95,252,0.35)] hover:opacity-95 [font-family:var(--font-home-mono),ui-monospace,monospace]"
              >
                Apply filters
              </Button>
              {filtersActive ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-[4px] border-[var(--sf-border)]"
                  onClick={clearFilters}
                >
                  Clear
                </Button>
              ) : null}
            </div>
          </form>

          {loading ? (
            <p className="py-8 text-center text-sm text-[var(--sf-muted)]" role="status">
              Loading…
            </p>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--sf-border)] bg-[var(--sf-surface)]/60 px-4 py-10 text-center">
              <ScrollText className="mx-auto mb-3 h-8 w-8 text-[var(--sf-blue)]" aria-hidden />
              <p className="text-sm text-[var(--sf-muted)]">
                {filtersActive ? "No audit events match these filters." : "No audit events yet."}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-[var(--sf-surface)] text-[0.6875rem] uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
                      <th className="rounded-l-xl px-4 py-3 font-normal">When</th>
                      <th className="px-4 py-3 font-normal">Action</th>
                      <th className="px-4 py-3 font-normal">Actor</th>
                      <th className="px-4 py-3 font-normal">Resource</th>
                      <th className="px-4 py-3 font-normal">Outcome</th>
                      <th className="rounded-r-xl px-4 py-3 font-normal">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--sf-border)]">
                    {items.map((row) => {
                      const highlight = isHighlightedAuditAction(row.action);
                      const label = auditHighlightLabel(row.action);
                      return (
                        <tr
                          key={row.id}
                          className={cn(
                            "transition-colors hover:bg-[var(--sf-surface)]/70",
                            highlight && "bg-destructive/10",
                          )}
                          data-testid="audit-row"
                          data-highlighted={highlight ? "true" : "false"}
                          aria-label={label ?? undefined}
                        >
                          <td className="whitespace-nowrap px-4 py-3.5 align-middle text-[var(--sf-muted)]">
                            {formatWhen(row.at)}
                          </td>
                          <td className="px-4 py-3.5 align-middle">
                            <span className="font-mono text-xs text-[var(--sf-ink)]">
                              {row.action}
                            </span>
                            {label ? (
                              <p className="mt-0.5 text-[0.6875rem] font-medium text-destructive">
                                {label}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 align-middle">
                            <p className="font-mono text-xs text-[var(--sf-ink)]">
                              {row.actorId ? shortId(row.actorId) : "—"}
                            </p>
                            {row.actorRole ? (
                              <p className="mt-0.5 text-[0.6875rem] uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
                                {row.actorRole}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 align-middle">
                            <p className="text-xs font-medium text-[var(--sf-ink)]">
                              {row.resourceType}
                            </p>
                            {row.resourceId ? (
                              <p className="mt-0.5 font-mono text-xs text-[var(--sf-muted)]">
                                {shortId(row.resourceId)}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 align-middle">
                            <OutcomeBadge outcome={row.outcome} />
                          </td>
                          <td className="max-w-[14rem] px-4 py-3.5 align-middle text-[var(--sf-muted)]">
                            <span className="line-clamp-2" data-testid="audit-reason">
                              {row.reason ?? "—"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {showPagination ? (
                <nav
                  className="mt-5 flex items-center justify-between gap-4 border-t border-[var(--sf-border)] pt-4"
                  aria-label="Pagination"
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-lg border-[var(--sf-border)]"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <p
                    className="text-sm text-[var(--sf-muted)]"
                    data-testid="audit-page"
                  >
                    Page {page} of {totalPages}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-lg border-[var(--sf-border)]"
                    disabled={loading || page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </nav>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterField({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="text-[0.6875rem] font-medium uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

function OutcomeBadge({ outcome }: { outcome: string }) {
  const allow = outcome === "ALLOW";
  return (
    <span
      className={cn(
        "inline-flex rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-medium [font-family:var(--font-home-mono),ui-monospace,monospace]",
        allow
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-800",
      )}
    >
      {outcome}
    </span>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof ScrollText;
  tone: "primary" | "amber" | "blue" | "muted";
}) {
  let iconWrap = "bg-[var(--sf-surface)] text-[var(--sf-muted)]";
  if (tone === "primary") {
    iconWrap = "bg-[var(--sf-surface-high)] text-[var(--sf-blue)]";
  } else if (tone === "amber") {
    iconWrap = "bg-amber-50 text-amber-800";
  } else if (tone === "blue") {
    iconWrap = "bg-[var(--sf-surface)] text-[var(--sf-blue)]";
  }

  return (
    <div className="flex items-center justify-between rounded-2xl border border-[var(--sf-border)] bg-white p-4 shadow-[0_1px_2px_rgba(12,95,252,0.04)]">
      <div>
        <p className="text-[0.6875rem] font-medium uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
          {label}
        </p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]">
          {value}
        </p>
        <p className="mt-1 text-xs text-[var(--sf-muted)]">{hint}</p>
      </div>
      <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl", iconWrap)}>
        <Icon className="h-5 w-5" aria-hidden />
      </div>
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
