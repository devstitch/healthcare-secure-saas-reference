"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/client/api";
import {
  listPrivacyAudit,
  searchPatients,
  type PrivacyAuditEvent,
  type PrivacyAuditQuery,
} from "@/client/api/healthcare";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { friendlyAuditAction } from "@/lib/privacy-audit-labels";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;

type Filters = {
  mrn: string;
  patientId: string;
  patientLabel: string;
  actorId: string;
  action: string;
  emergency: "" | "true" | "false";
  outcome: "" | "ALLOW" | "DENY";
  from: string;
  to: string;
};

const empty: Filters = {
  mrn: "",
  patientId: "",
  patientLabel: "",
  actorId: "",
  action: "",
  emergency: "",
  outcome: "",
  from: "",
  to: "",
};

const fieldClass =
  "h-10 w-full rounded-xl border border-[var(--sf-border)] bg-white px-3 text-sm text-[var(--sf-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]";

function toIsoOrRaw(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return `${value}:00.000Z`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) return `${value}.000Z`;
  return value;
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(d);
}

function buildQuery(page: number, f: Filters): PrivacyAuditQuery {
  const q: PrivacyAuditQuery = { page, size: PAGE_SIZE };
  if (f.patientId) q.patientId = f.patientId;
  if (f.actorId.trim()) q.actorId = f.actorId.trim();
  if (f.action.trim()) q.action = f.action.trim();
  if (f.emergency === "true" || f.emergency === "false") q.emergency = f.emergency;
  if (f.outcome === "ALLOW" || f.outcome === "DENY") q.outcome = f.outcome;
  if (f.from.trim()) q.from = toIsoOrRaw(f.from.trim());
  if (f.to.trim()) q.to = toIsoOrRaw(f.to.trim());
  return q;
}

/**
 * Privacy audit explorer — MRN via POST only; UUID filters on GET (H29-T1 / HC-12).
 * No clinical content; emergency + deny rows highlighted with accessible labels.
 */
export function PrivacyAuditExplorer() {
  const [draft, setDraft] = useState<Filters>(empty);
  const [applied, setApplied] = useState<Filters>(empty);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PrivacyAuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listPrivacyAudit(buildQuery(page, applied));
      setItems(res.items);
      setTotal(res.total);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function lookupPatient() {
    const mrn = draft.mrn.trim();
    if (!mrn) {
      setLookupError("Enter an MRN to look up.");
      return;
    }
    setLookingUp(true);
    setLookupError(null);
    try {
      const hits = await searchPatients({ mrn });
      const hit = hits[0];
      if (!hit) {
        setLookupError("No patient matched that MRN.");
        setDraft((d) => ({ ...d, patientId: "", patientLabel: "" }));
        return;
      }
      setDraft((d) => ({
        ...d,
        patientId: hit.id,
        patientLabel: `${hit.legalName} · ${hit.mrn}`,
        mrn: "",
      }));
    } catch {
      setLookupError("Lookup failed. Try again.");
    } finally {
      setLookingUp(false);
    }
  }

  function applyFilters() {
    setPage(1);
    setApplied({ ...draft });
  }

  function clearFilters() {
    setDraft(empty);
    setApplied(empty);
    setPage(1);
    setLookupError(null);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE) || 1);

  return (
    <div className="space-y-6" data-testid="privacy-audit-explorer">
      <form
        className="grid gap-3 rounded-2xl border border-[var(--sf-border)] bg-white p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-6"
        data-testid="privacy-audit-filters"
        onSubmit={(e) => {
          e.preventDefault();
          applyFilters();
        }}
      >
        <div className="space-y-1 sm:col-span-2 lg:col-span-3">
          <Label htmlFor="privacy-mrn">Patient (MRN lookup)</Label>
          <div className="flex flex-wrap gap-2">
            <input
              id="privacy-mrn"
              data-testid="privacy-audit-mrn"
              value={draft.mrn}
              onChange={(e) => setDraft((d) => ({ ...d, mrn: e.target.value }))}
              placeholder="Exact MRN"
              autoComplete="off"
              className={cn(fieldClass, "max-w-xs")}
            />
            <Button
              type="button"
              variant="outline"
              data-testid="privacy-audit-mrn-lookup"
              disabled={lookingUp}
              onClick={() => void lookupPatient()}
            >
              {lookingUp ? "Looking up…" : "Look up"}
            </Button>
            {draft.patientId ? (
              <span
                className="inline-flex items-center rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] px-3 text-sm"
                data-testid="privacy-audit-patient-chip"
              >
                {draft.patientLabel}
                <button
                  type="button"
                  className="ml-2 text-[var(--sf-muted)] underline"
                  data-testid="privacy-audit-patient-clear"
                  onClick={() =>
                    setDraft((d) => ({ ...d, patientId: "", patientLabel: "", mrn: "" }))
                  }
                >
                  Clear
                </button>
              </span>
            ) : null}
          </div>
          {lookupError ? (
            <p className="text-sm text-destructive" role="alert">
              {lookupError}
            </p>
          ) : (
            <p className="text-xs text-[var(--sf-muted)]">
              MRN is sent by POST only — never placed in the page URL.
            </p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="privacy-actor">Actor id</Label>
          <input
            id="privacy-actor"
            data-testid="privacy-audit-actor"
            value={draft.actorId}
            onChange={(e) => setDraft((d) => ({ ...d, actorId: e.target.value }))}
            className={fieldClass}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="privacy-action">Action</Label>
          <input
            id="privacy-action"
            data-testid="privacy-audit-action"
            value={draft.action}
            onChange={(e) => setDraft((d) => ({ ...d, action: e.target.value }))}
            placeholder="PHI_VIEWED"
            className={fieldClass}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="privacy-emergency">Emergency</Label>
          <select
            id="privacy-emergency"
            data-testid="privacy-audit-emergency"
            value={draft.emergency}
            onChange={(e) =>
              setDraft((d) => ({
                ...d,
                emergency: e.target.value as Filters["emergency"],
              }))
            }
            className={fieldClass}
          >
            <option value="">Any</option>
            <option value="true">Emergency only</option>
            <option value="false">Non-emergency</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="privacy-outcome">Outcome</Label>
          <select
            id="privacy-outcome"
            data-testid="privacy-audit-outcome"
            value={draft.outcome}
            onChange={(e) =>
              setDraft((d) => ({
                ...d,
                outcome: e.target.value as Filters["outcome"],
              }))
            }
            className={fieldClass}
          >
            <option value="">Any</option>
            <option value="ALLOW">Allow</option>
            <option value="DENY">Deny</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="privacy-from">From</Label>
          <input
            id="privacy-from"
            type="datetime-local"
            data-testid="privacy-audit-from"
            value={draft.from}
            onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
            className={fieldClass}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="privacy-to">To</Label>
          <input
            id="privacy-to"
            type="datetime-local"
            data-testid="privacy-audit-to"
            value={draft.to}
            onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
            className={fieldClass}
          />
        </div>

        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-3">
          <Button type="submit" data-testid="privacy-audit-apply">
            Apply filters
          </Button>
          <Button type="button" variant="outline" data-testid="privacy-audit-clear" onClick={clearFilters}>
            Clear
          </Button>
          {applied.patientId ? (
            <Link
              href={`/privacy/patients/${applied.patientId}/access-report`}
              className="text-sm text-[var(--sf-blue)] underline"
              data-testid="privacy-audit-open-report"
            >
              Open access report
            </Link>
          ) : null}
        </div>
      </form>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-2xl border border-[var(--sf-border)] bg-white">
        <table className="w-full min-w-[40rem] text-left text-sm" data-testid="privacy-audit-table">
          <thead className="border-b border-[var(--sf-border)] text-xs uppercase tracking-wide text-[var(--sf-muted)]">
            <tr>
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Actor role</th>
              <th className="px-4 py-3 font-medium">Outcome</th>
              <th className="px-4 py-3 font-medium">Flags</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-[var(--sf-muted)]">
                  Loading…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-[var(--sf-muted)]">
                  No events match these filters.
                </td>
              </tr>
            ) : (
              items.map((row) => {
                const denied = row.outcome === "DENY" || row.action === "ACCESS_DENIED";
                const emergency = row.emergency;
                return (
                  <tr
                    key={row.id}
                    data-testid="privacy-audit-row"
                    className={cn(
                      "border-b border-[var(--sf-border)] last:border-0",
                      denied && "bg-red-50",
                      emergency && !denied && "bg-amber-50",
                    )}
                  >
                    <td className="px-4 py-3 text-[var(--sf-muted)]">{formatWhen(row.at)}</td>
                    <td className="px-4 py-3 text-[var(--sf-ink)]">
                      {friendlyAuditAction(row.action)}
                    </td>
                    <td className="px-4 py-3">{row.actorRole.replaceAll("_", " ")}</td>
                    <td className="px-4 py-3">{row.outcome}</td>
                    <td className="px-4 py-3">
                      <span className="flex flex-wrap gap-1">
                        {emergency ? (
                          <span
                            className="rounded-md bg-amber-200/80 px-2 py-0.5 text-xs font-medium text-amber-950"
                            aria-label="Emergency access event"
                          >
                            Emergency
                          </span>
                        ) : null}
                        {denied ? (
                          <span
                            className="rounded-md bg-red-200/80 px-2 py-0.5 text-xs font-medium text-red-950"
                            aria-label="Denied access"
                          >
                            Denied
                          </span>
                        ) : null}
                        {!emergency && !denied ? (
                          <span className="text-xs text-[var(--sf-muted)]">—</span>
                        ) : null}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center gap-3" data-testid="privacy-audit-pagination">
          <Button
            type="button"
            variant="outline"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <span className="text-sm text-[var(--sf-muted)]">
            Page {page} of {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
