"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listCases, type CaseView, type Paginated } from "@/client/api";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { Button } from "@/components/ui/button";

const PAGE_SIZE = 10;

function isMaskedNationalId(value: string): boolean {
  return value.includes("•") && !/[A-Za-z0-9]{5,}/.test(value.replace(/[•\s]/g, ""));
}

export function CaseList({ initialData }: { initialData?: Paginated<CaseView> }) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["cases", "list", page, PAGE_SIZE],
    queryFn: () => listCases({ page, size: PAGE_SIZE }),
    initialData: page === 1 ? initialData : undefined,
  });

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

  if (data.items.length === 0) {
    return (
      <div className="space-y-4 rounded-lg border border-dashed border-border p-8 text-center">
        <p className="text-muted-foreground">You have no cases yet.</p>
        <Button asChild>
          <Link href="/cases/new">Start a new case</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          {data.total} case{data.total === 1 ? "" : "s"}
        </p>
        <Button asChild variant="outline" size="sm">
          <Link href="/cases/new">Start a new case</Link>
        </Button>
      </div>

      <ul className="divide-y divide-border rounded-lg border border-border" data-testid="case-list">
        {data.items.map((item) => (
          <CaseListRow key={item.id} item={item} />
        ))}
      </ul>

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

function CaseListRow({ item }: { item: CaseView }) {
  const canUpdate = item.allowedActions.includes("update");
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/cases/${item.id}`}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            {item.fullName}
          </Link>
          <CaseStatusBadge status={item.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          National ID:{" "}
          <span data-testid="list-national-id">
            {isMaskedNationalId(item.nationalId) ? item.nationalId : "•••• ----"}
          </span>
        </p>
        {"dateOfBirth" in item ? (
          <p className="text-xs text-muted-foreground">DOB: {item.dateOfBirth}</p>
        ) : null}
      </div>
      <div className="flex gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href={`/cases/${item.id}`}>View</Link>
        </Button>
        {canUpdate ? (
          <Button asChild size="sm">
            <Link href={`/cases/${item.id}/edit`}>Edit</Link>
          </Button>
        ) : null}
      </div>
    </li>
  );
}
