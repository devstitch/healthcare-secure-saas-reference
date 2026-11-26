"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Eye,
  FileEdit,
  FolderOpen,
  Info,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { listCases, type CaseView, type Paginated } from "@/client/api";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 6;

const STATUS_FILTERS = [
  "ALL",
  "DRAFT",
  "SUBMITTED",
  "IN_REVIEW",
  "INFO_REQUESTED",
  "APPROVED",
  "REJECTED",
  "CLOSED",
] as const;

function isMaskedNationalId(value: string): boolean {
  return value.includes("•") && !/[A-Za-z0-9]{5,}/.test(value.replace(/[•\s]/g, ""));
}

function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}…` : id;
}

export function CaseList({ initialData }: { initialData?: Paginated<CaseView> }) {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>("ALL");
  const [queryText, setQueryText] = useState("");

  const query = useQuery({
    queryKey: ["cases", "list", page, PAGE_SIZE],
    queryFn: () => listCases({ page, size: PAGE_SIZE }),
    initialData: page === 1 ? initialData : undefined,
  });

  const items = useMemo(() => query.data?.items ?? [], [query.data?.items]);
  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.fullName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.nationalId.toLowerCase().includes(q)
      );
    });
  }, [items, queryText, statusFilter]);

  const pageStats = useMemo(() => {
    const count = (status: string) => items.filter((i) => i.status === status).length;
    return {
      total: query.data?.total ?? 0,
      draft: count("DRAFT"),
      infoRequested: count("INFO_REQUESTED"),
      open: items.filter((i) =>
        ["SUBMITTED", "IN_REVIEW", "INFO_REQUESTED"].includes(i.status),
      ).length,
    };
  }, [items, query.data?.total]);

  if (query.isLoading && !query.data) {
    return (
      <p className="px-6 py-10 text-sm text-[var(--sf-muted)]" role="status">
        Loading…
      </p>
    );
  }

  if (query.isError) {
    return (
      <p className="px-6 py-10 text-sm text-destructive" role="alert">
        Something went wrong
      </p>
    );
  }

  const data = query.data!;
  const totalPages = Math.max(1, Math.ceil(data.total / data.size));

  return (
    <div className="pb-16 text-[var(--sf-ink)]">
      {/* Banner — landing palette */}
      <section className="relative overflow-hidden border-b border-[var(--sf-border)] bg-[var(--sf-surface)] px-4 py-8 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,rgba(21,185,254,0.16),transparent_50%),radial-gradient(ellipse_at_10%_40%,rgba(12,95,252,0.1),transparent_45%)]"
          aria-hidden
        />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--sf-border)] bg-white px-3 py-1 text-[0.6875rem] font-medium text-[var(--sf-ink)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--sf-blue)]" aria-hidden />
                Secure workspace
              </span>
              <span className="text-xs text-[var(--sf-muted)]">
                Masked national ID · audited actions
              </span>
            </div>
            <h1 className="text-[clamp(1.75rem,3vw,2.25rem)] font-semibold tracking-tight text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]">
              My cases
            </h1>
            <p className="text-sm leading-relaxed text-[var(--sf-muted)] sm:text-base">
              Open intake cases, respond when information is requested, and track status through
              the server-enforced lifecycle.
            </p>
          </div>
          <Button
            asChild
            className="h-11 shrink-0 rounded-[4px] bg-[linear-gradient(90deg,#0c5ffc_0%,#0c5ffc_60%,#15b9fe_100%)] px-5 text-white shadow-[0_4px_12px_-2px_rgba(12,95,252,0.35)] hover:opacity-95 [font-family:var(--font-home-mono),ui-monospace,monospace]"
          >
            <Link href="/cases/new">
              <Plus className="h-4 w-4" aria-hidden />
              New case
            </Link>
          </Button>
        </div>
      </section>

      {/* Stats — total from API; status counts from this page */}
      <div className="relative z-10 -mt-5 grid grid-cols-1 gap-3 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <StatCard
          label="Total cases"
          value={String(pageStats.total)}
          hint="Across all pages"
          icon={FolderOpen}
          tone="primary"
        />
        <StatCard
          label="Needs response"
          value={String(pageStats.infoRequested)}
          hint="INFO_REQUESTED on this page"
          icon={Info}
          tone="amber"
        />
        <StatCard
          label="In flight"
          value={String(pageStats.open)}
          hint="Submitted / review on this page"
          icon={ClipboardList}
          tone="blue"
        />
        <StatCard
          label="Drafts"
          value={String(pageStats.draft)}
          hint="Editable on this page"
          icon={FileEdit}
          tone="muted"
        />
      </div>

      {/* Table panel */}
      <div className="mt-6 px-4 sm:px-6 lg:px-8">
        {data.items.length === 0 ? (
          <div className="space-y-4 rounded-2xl border border-dashed border-[var(--sf-border)] bg-white p-10 text-center shadow-[0_1px_2px_rgba(12,95,252,0.04)]">
            <p className="text-[var(--sf-muted)]">You have no cases yet.</p>
            <Button
              asChild
              className="rounded-[4px] bg-[linear-gradient(90deg,#0c5ffc_0%,#0c5ffc_60%,#15b9fe_100%)] text-white shadow-[0_4px_12px_-2px_rgba(12,95,252,0.35)] hover:opacity-95"
            >
              <Link href="/cases/new">Start a new case</Link>
            </Button>
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--sf-border)] bg-white p-4 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6">
            <div className="mb-5 flex w-full flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1 md:max-w-sm">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sf-muted)]"
                  aria-hidden
                />
                <input
                  type="search"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Search name or case id…"
                  className="h-10 w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] pl-9 pr-3 text-sm text-[var(--sf-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
                  aria-label="Search cases"
                />
              </div>
              <div className="relative shrink-0">
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as (typeof STATUS_FILTERS)[number])
                  }
                  className="h-10 appearance-none rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] py-2 pl-3 pr-9 text-sm text-[var(--sf-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
                  aria-label="Filter by status"
                >
                  {STATUS_FILTERS.map((s) => (
                    <option key={s} value={s}>
                      {s === "ALL" ? "All statuses" : s.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sf-muted)]"
                  aria-hidden
                />
              </div>
            </div>

            <div className="overflow-x-auto" data-testid="case-list">
              <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[var(--sf-surface)] text-[0.6875rem] uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
                    <th className="rounded-l-xl px-4 py-3 font-medium">Case & client</th>
                    <th className="px-4 py-3 font-medium">National ID</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="rounded-r-xl px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sf-border)]">
                  {filtered.map((item) => (
                    <CaseTableRow key={item.id} item={item} />
                  ))}
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[var(--sf-muted)]">
                        No cases match this filter on the current page.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            {totalPages > 1 ? (
              <nav
                className="mt-5 flex items-center justify-between gap-4 border-t border-[var(--sf-border)] pt-4"
                aria-label="Pagination"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-lg"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <p className="text-sm text-[var(--sf-muted)]">
                  Page {page} of {totalPages}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-lg"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </nav>
            ) : null}
          </div>
        )}
      </div>
    </div>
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
  icon: typeof FolderOpen;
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

function CaseTableRow({ item }: { item: CaseView }) {
  const canUpdate = item.allowedActions.includes("update");
  const nationalId = isMaskedNationalId(item.nationalId) ? item.nationalId : "•••• ----";

  return (
    <tr className="transition-colors hover:bg-[var(--sf-surface)]/70">
      <td className="px-4 py-4 align-middle">
        <div className="flex flex-wrap items-center gap-2 font-semibold text-[var(--sf-ink)]">
          <Link
            href={`/cases/${item.id}`}
            className="underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
          >
            {item.fullName}
          </Link>
          {item.status === "APPROVED" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden />
          ) : null}
        </div>
        <p className="mt-0.5 font-mono text-xs text-[var(--sf-muted)]">{shortId(item.id)}</p>
      </td>
      <td className="px-4 py-4 align-middle">
        <span data-testid="list-national-id" className="font-mono text-xs text-[var(--sf-muted)]">
          {nationalId}
        </span>
      </td>
      <td className="px-4 py-4 align-middle">
        <CaseStatusBadge status={item.status} />
      </td>
      <td className="px-4 py-4 align-middle">
        <div className="flex items-center justify-end gap-3">
          <Link
            href={`/cases/${item.id}`}
            aria-label={`View ${item.fullName}`}
            title="View"
            className="inline-flex text-[var(--sf-ink)] transition-colors hover:text-[var(--sf-blue)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
          >
            <Eye className="h-4 w-4" aria-hidden />
          </Link>
          {canUpdate ? (
            <Link
              href={`/cases/${item.id}/edit`}
              aria-label={`Edit ${item.fullName}`}
              title="Edit"
              className="inline-flex text-[var(--sf-ink)] transition-colors hover:text-[var(--sf-blue)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
            >
              <Pencil className="h-4 w-4" aria-hidden />
            </Link>
          ) : null}
        </div>
      </td>
    </tr>
  );
}
