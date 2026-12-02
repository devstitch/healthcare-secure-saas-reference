"use client";

import Link from "next/link";
import { Filter, Search } from "lucide-react";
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
  "h-11 w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0C5FFC] focus:ring-2 focus:ring-[#0C5FFC]/20";

function toIsoOrRaw(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return `${value}:00.000Z`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) return `${value}.000Z`;
  return value;
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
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
        className="space-y-5 rounded-2xl border border-[#E6EAF2] bg-white p-5 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] sm:p-6"
        data-testid="privacy-audit-filters"
        onSubmit={(e) => {
          e.preventDefault();
          applyFilters();
        }}
      >
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
            <Filter className="h-4 w-4" aria-hidden />
          </span>
          <h2 className="text-base font-semibold text-[#0F172A]">Filters</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
            <Label htmlFor="privacy-mrn" className="text-[0.75rem] font-medium text-[#64748B]">
              Patient (MRN lookup)
            </Label>
            <div className="flex flex-wrap gap-2">
              <input
                id="privacy-mrn"
                data-testid="privacy-audit-mrn"
                value={draft.mrn}
                onChange={(e) => setDraft((d) => ({ ...d, mrn: e.target.value }))}
                placeholder="Exact MRN…"
                autoComplete="off"
                className={cn(fieldClass, "max-w-xs")}
              />
              <Button
                type="button"
                variant="outline"
                data-testid="privacy-audit-mrn-lookup"
                disabled={lookingUp}
                onClick={() => void lookupPatient()}
                className="h-11 gap-2 rounded-[12px] border-[#E2E8F0]"
              >
                <Search className="h-4 w-4" aria-hidden />
                {lookingUp ? "Looking up…" : "Look up"}
              </Button>
              {draft.patientId ? (
                <span
                  className="inline-flex items-center rounded-[12px] border border-[#BFDBFE] bg-[#E8F1FF] px-3 text-sm text-[#0C5FFC]"
                  data-testid="privacy-audit-patient-chip"
                >
                  {draft.patientLabel}
                  <button
                    type="button"
                    className="ml-2 text-[#64748B] underline"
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
              <p className="text-sm text-[#B91C1C]" role="alert">
                {lookupError}
              </p>
            ) : (
              <p className="text-xs text-[#64748B]">
                MRN is sent by POST only — never placed in the page URL.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="privacy-actor" className="text-[0.75rem] font-medium text-[#64748B]">
              Actor id
            </Label>
            <input
              id="privacy-actor"
              data-testid="privacy-audit-actor"
              value={draft.actorId}
              onChange={(e) => setDraft((d) => ({ ...d, actorId: e.target.value }))}
              placeholder="Actor UUID…"
              className={fieldClass}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="privacy-action" className="text-[0.75rem] font-medium text-[#64748B]">
              Action
            </Label>
            <input
              id="privacy-action"
              data-testid="privacy-audit-action"
              value={draft.action}
              onChange={(e) => setDraft((d) => ({ ...d, action: e.target.value }))}
              placeholder="e.g. PHI_VIEWED"
              className={fieldClass}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="privacy-emergency" className="text-[0.75rem] font-medium text-[#64748B]">
              Emergency
            </Label>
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
          <div className="space-y-1.5">
            <Label htmlFor="privacy-outcome" className="text-[0.75rem] font-medium text-[#64748B]">
              Outcome
            </Label>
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
          <div className="space-y-1.5">
            <Label htmlFor="privacy-from" className="text-[0.75rem] font-medium text-[#64748B]">
              From
            </Label>
            <input
              id="privacy-from"
              type="datetime-local"
              data-testid="privacy-audit-from"
              value={draft.from}
              onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
              className={fieldClass}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="privacy-to" className="text-[0.75rem] font-medium text-[#64748B]">
              To
            </Label>
            <input
              id="privacy-to"
              type="datetime-local"
              data-testid="privacy-audit-to"
              value={draft.to}
              onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
              className={fieldClass}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            data-testid="privacy-audit-apply"
            className="h-11 rounded-[12px] bg-[#0C5FFC] px-5 font-medium text-white hover:bg-[#0A54E0]"
          >
            Apply filters
          </Button>
          <Button
            type="button"
            variant="outline"
            data-testid="privacy-audit-clear"
            onClick={clearFilters}
            className="h-11 rounded-[12px] border-[#E2E8F0]"
          >
            Clear
          </Button>
          {applied.patientId ? (
            <Link
              href={`/privacy/patients/${applied.patientId}/access-report`}
              className="text-sm font-medium text-[#0C5FFC] underline underline-offset-2"
              data-testid="privacy-audit-open-report"
            >
              Open access report
            </Link>
          ) : null}
        </div>
      </form>

      {error ? (
        <p className="text-sm text-[#B91C1C]" role="alert">
          {error}
        </p>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-[#E6EAF2] bg-white shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm" data-testid="privacy-audit-table">
            <thead className="bg-[#F8FAFC] text-[0.6875rem] uppercase tracking-wide text-[#64748B]">
              <tr>
                <th className="px-5 py-3 font-semibold">When</th>
                <th className="px-5 py-3 font-semibold">Action</th>
                <th className="px-5 py-3 font-semibold">Actor role</th>
                <th className="px-5 py-3 font-semibold">Outcome</th>
                <th className="px-5 py-3 font-semibold">Flags</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-[#64748B]">
                    Loading…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-[#64748B]">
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
                        "border-t border-[#EEF2F7]",
                        denied && "bg-[#FEF2F2]",
                        emergency && !denied && "bg-[#FFFBEB]",
                      )}
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-[#64748B]">
                        {formatWhen(row.at)}
                      </td>
                      <td className="px-5 py-3.5 text-[#0F172A]">
                        {friendlyAuditAction(row.action)}
                      </td>
                      <td className="px-5 py-3.5 text-[#0F172A]">
                        {row.actorRole.replaceAll("_", " ")}
                      </td>
                      <td className="px-5 py-3.5 text-[#0F172A]">{row.outcome}</td>
                      <td className="px-5 py-3.5">
                        <span className="flex flex-wrap gap-1">
                          {emergency ? (
                            <span
                              className="inline-flex rounded-full bg-[#FDE68A] px-2.5 py-0.5 text-[0.6875rem] font-semibold text-[#92400E]"
                              aria-label="Emergency access event"
                            >
                              Emergency
                            </span>
                          ) : null}
                          {denied ? (
                            <span
                              className="inline-flex rounded-full bg-[#FECACA] px-2.5 py-0.5 text-[0.6875rem] font-semibold text-[#991B1B]"
                              aria-label="Denied access"
                            >
                              Denied
                            </span>
                          ) : null}
                          {!emergency && !denied ? (
                            <span className="text-xs text-[#94A3B8]">—</span>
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

        {total > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EAF2] px-5 py-3.5 text-sm text-[#64748B]">
            <p>
              {total} {total === 1 ? "event" : "events"}
            </p>
            {totalPages > 1 ? (
              <div className="flex items-center gap-2" data-testid="privacy-audit-pagination">
                <Button
                  type="button"
                  variant="outline"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 rounded-lg border-[#E2E8F0] px-3"
                >
                  Previous
                </Button>
                <span>
                  {page} – {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="h-8 rounded-lg border-[#E2E8F0] px-3"
                >
                  Next
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
