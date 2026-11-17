"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { listCases, type CaseView, type Paginated } from "@/client/api";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { StatusEnum } from "@/shared/schemas";

const PAGE_SIZE = 20;
const STATUS_OPTIONS = StatusEnum.options;

/**
 * Team assigned-case list. Items come only from GET /api/cases —
 * no client-side role filtering (H9-T1). Status filter is a display filter.
 */
export function ReviewCaseList({ initialData }: { initialData?: Paginated<CaseView> }) {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const query = useQuery({
    queryKey: ["cases", "review", page, PAGE_SIZE],
    queryFn: () => listCases({ page, size: PAGE_SIZE }),
    initialData: page === 1 ? initialData : undefined,
  });

  const visibleItems = useMemo(() => {
    const items = query.data?.items ?? [];
    if (statusFilter === "ALL") return items;
    return items.filter((c) => c.status === statusFilter);
  }, [query.data?.items, statusFilter]);

  if (query.isLoading && !query.data) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Loading…
      </p>
    );
  }

  if (query.isError) {
    return (
      <p className="text-sm text-destructive" role="alert">
        Something went wrong
      </p>
    );
  }

  const data = query.data!;
  const totalPages = Math.max(1, Math.ceil(data.total / data.size));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <Label htmlFor="status-filter">Status</Label>
          <select
            id="status-filter"
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            data-testid="status-filter"
          >
            <option value="ALL">All</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <p className="text-sm text-muted-foreground" data-testid="review-list-count">
          Showing {visibleItems.length} of {data.items.length} returned
        </p>
      </div>

      {data.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center">
          <p className="text-muted-foreground">No assigned cases.</p>
        </div>
      ) : visibleItems.length === 0 ? (
        <p className="text-sm text-muted-foreground">No cases match this status filter.</p>
      ) : (
        <ul
          className="divide-y divide-border rounded-lg border border-border"
          data-testid="review-case-list"
        >
          {visibleItems.map((item) => (
            <ReviewRow key={item.id} item={item} />
          ))}
        </ul>
      )}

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
        <p className="text-sm text-muted-foreground">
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
    </div>
  );
}

function ReviewRow({ item }: { item: CaseView }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/review/${item.id}`}
            className="font-medium underline-offset-4 hover:underline"
          >
            {item.fullName}
          </Link>
          <CaseStatusBadge status={item.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          National ID: <span data-testid="review-national-id">{item.nationalId}</span>
        </p>
      </div>
      <Button asChild variant="outline" size="sm">
        <Link href={`/review/${item.id}`}>Open</Link>
      </Button>
    </li>
  );
}
