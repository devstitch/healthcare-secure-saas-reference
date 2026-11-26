"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ClipboardCheck, Eye, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { listCases, type CaseView, type Paginated } from "@/client/api";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { Button } from "@/components/ui/button";
import { StatusEnum } from "@/shared/schemas";

const PAGE_SIZE = 6;
const STATUS_OPTIONS = StatusEnum.options;

function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}…` : id;
}

/**
 * Team assigned-case list. Items come only from GET /api/cases —
 * no client-side role filtering (H9-T1). Status filter is a display filter.
 */
export function ReviewCaseList({ initialData }: { initialData?: Paginated<CaseView> }) {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [queryText, setQueryText] = useState("");

  const query = useQuery({
    queryKey: ["cases", "review", page, PAGE_SIZE],
    queryFn: () => listCases({ page, size: PAGE_SIZE }),
    initialData: page === 1 ? initialData : undefined,
  });

  const visibleItems = useMemo(() => {
    const items = query.data?.items ?? [];
    const q = queryText.trim().toLowerCase();
    return items.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.nationalId.toLowerCase().includes(q)
      );
    });
  }, [query.data?.items, queryText, statusFilter]);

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
      <section className="relative overflow-hidden border-b border-[var(--sf-border)] bg-[var(--sf-surface)] px-4 py-8 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,rgba(21,185,254,0.16),transparent_50%),radial-gradient(ellipse_at_10%_40%,rgba(12,95,252,0.1),transparent_45%)]"
          aria-hidden
        />
        <div className="relative max-w-2xl space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--sf-border)] bg-white px-3 py-1 text-[0.6875rem] font-normal text-[var(--sf-ink)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--sf-blue)]" aria-hidden />
              Team review
            </span>
            <span className="text-xs text-[var(--sf-muted)]">
              Assigned queue · masked national ID
            </span>
          </div>
          <h1 className="text-[clamp(1.75rem,3vw,2.25rem)] font-semibold tracking-tight text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]">
            Assigned cases
          </h1>
          <p className="text-sm leading-relaxed text-[var(--sf-muted)] sm:text-base">
            Review cases assigned to you. Open a case to start review, request information, or
            decide — all actions follow server policy.
          </p>
        </div>
      </section>

      <div className="mt-6 min-w-0 overflow-x-clip px-4 sm:px-6 lg:px-8">
        {data.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--sf-border)] bg-white p-10 text-center shadow-[0_1px_2px_rgba(12,95,252,0.04)]">
            <ClipboardCheck className="mx-auto mb-3 h-8 w-8 text-[var(--sf-blue)]" aria-hidden />
            <p className="text-[var(--sf-muted)]">No assigned cases.</p>
          </div>
        ) : (
          <div className="min-w-0 rounded-2xl border border-[var(--sf-border)] bg-white p-4 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6">
            <div className="mb-5 flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1 md:max-w-sm">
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
                  aria-label="Search assigned cases"
                />
              </div>
              <div className="relative shrink-0">
                <label htmlFor="status-filter" className="sr-only">
                  Status
                </label>
                <select
                  id="status-filter"
                  data-testid="status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 appearance-none rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] py-2 pl-3 pr-9 text-sm text-[var(--sf-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
                  aria-label="Filter by status"
                >
                  <option value="ALL">All statuses</option>
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sf-muted)]"
                  aria-hidden
                />
              </div>
              <p className="sr-only" data-testid="review-list-count">
                Showing {visibleItems.length} of {data.items.length} returned
              </p>
            </div>

            {visibleItems.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--sf-muted)]">
                No cases match this status filter.
              </p>
            ) : (
              <div className="w-full min-w-0" data-testid="review-case-list">
                {/* No min-width table — hide NID column under sm so 375px does not overflow (F-27). */}
                <table className="w-full table-fixed border-collapse text-left text-sm sm:table-auto">
                  <thead>
                    <tr className="bg-[var(--sf-surface)] text-[0.6875rem] uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
                      <th className="rounded-l-xl px-3 py-3 font-normal sm:px-4">Case & client</th>
                      <th className="hidden px-4 py-3 font-normal sm:table-cell">National ID</th>
                      <th className="px-3 py-3 font-normal sm:px-4">Status</th>
                      <th className="rounded-r-xl px-3 py-3 text-right font-normal sm:px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--sf-border)]">
                    {visibleItems.map((item) => (
                      <ReviewRow key={item.id} item={item} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}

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

function ReviewRow({ item }: { item: CaseView }) {
  return (
    <tr className="transition-colors hover:bg-[var(--sf-surface)]/70">
      <td className="min-w-0 px-3 py-4 align-middle sm:px-4">
        <Link
          href={`/review/${item.id}`}
          className="break-words font-normal text-[var(--sf-ink)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
        >
          {item.fullName}
        </Link>
        <p className="mt-0.5 font-mono text-xs text-[var(--sf-muted)]">{shortId(item.id)}</p>
        <p
          data-testid="review-national-id"
          className="mt-1 font-mono text-xs text-[var(--sf-muted)] sm:hidden"
        >
          {item.nationalId}
        </p>
      </td>
      <td className="hidden px-4 py-4 align-middle sm:table-cell">
        <span className="font-mono text-xs text-[var(--sf-muted)]">{item.nationalId}</span>
      </td>
      <td className="px-3 py-4 align-middle sm:px-4">
        <CaseStatusBadge status={item.status} />
      </td>
      <td className="px-3 py-4 align-middle sm:px-4">
        <div className="flex justify-end">
          <Link
            href={`/review/${item.id}`}
            aria-label={`Open ${item.fullName}`}
            title="Open"
            className="inline-flex text-[var(--sf-ink)] transition-colors hover:text-[var(--sf-blue)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
          >
            <Eye className="h-4 w-4" aria-hidden />
            <span className="sr-only">Open</span>
          </Link>
        </div>
      </td>
    </tr>
  );
}
