"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarRange, ShieldCheck, UserRound } from "lucide-react";
import type { AccessReportRow } from "@/client/api/healthcare";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Props = {
  initial: AccessReportRow[];
};

const PAGE_SIZE = 8;

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  // 12-hour clock with AM/PM so morning vs evening is unambiguous.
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

/** Display-only sequence for the filtered list — not a system UUID (HC-26). */
function reportDisplayId(index: number): string {
  return `AR-${String(index + 1).padStart(3, "0")}`;
}

function roleLabel(role: string): string {
  switch (role) {
    case "CLINICIAN":
      return "Clinician";
    case "FRONT_DESK":
      return "Front desk";
    case "ADMIN":
      return "Administrator";
    case "PRIVACY_OFFICER":
      return "Privacy officer";
    case "PATIENT":
      return "You";
    default:
      return role.replaceAll("_", " ");
  }
}

function roleTone(role: string): string {
  switch (role) {
    case "CLINICIAN":
      return "bg-[#E8F1FF] text-[#0C5FFC] ring-[#BFDBFE]";
    case "FRONT_DESK":
      return "bg-[#ECFDF5] text-[#047857] ring-[#A7F3D0]";
    case "PRIVACY_OFFICER":
      return "bg-[#F0FDFA] text-[#0F766E] ring-[#99F6E4]";
    case "ADMIN":
      return "bg-[#FFF7ED] text-[#C2410C] ring-[#FED7AA]";
    case "PATIENT":
      return "bg-[#F1F5F9] text-[#475569] ring-[#E2E8F0]";
    default:
      return "bg-[#F1F5F9] text-[#475569] ring-[#E2E8F0]";
  }
}

/**
 * Patient access report — role, display name, friendly action, date only (H20 / HC-26).
 * No internal IDs or clinical content.
 */
export function AccessReportPanel({ initial }: Props) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const rows = useMemo(() => {
    return initial.filter((row) => {
      const t = Date.parse(row.at);
      if (!Number.isFinite(t)) return false;
      if (from) {
        const start = Date.parse(`${from}T00:00:00.000Z`);
        if (Number.isFinite(start) && t < start) return false;
      }
      if (to) {
        const end = Date.parse(`${to}T23:59:59.999Z`);
        if (Number.isFinite(end) && t > end) return false;
      }
      return true;
    });
  }, [initial, from, to]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const showPagination = rows.length > 0;

  useEffect(() => {
    setPage(1);
  }, [from, to, initial]);

  useEffect(() => {
    if (page !== currentPage) setPage(currentPage);
  }, [page, currentPage]);

  const pageRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return rows.slice(start, start + PAGE_SIZE);
  }, [rows, currentPage]);

  const pageStart = rows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const pageEnd = Math.min(currentPage * PAGE_SIZE, rows.length);

  return (
    <div className="space-y-6" data-testid="access-report-panel">
      <div className="rounded-2xl border border-[#E6EAF2] bg-white p-5 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] sm:p-6">
        <div className="flex items-center gap-3"> 
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
            <ShieldCheck className="h-4 w-4" aria-hidden />
          </span>
          <p className="text-sm leading-relaxed text-[#64748B]" data-testid="access-report-explainer">
            This list shows who accessed your care record — staff role, name, what they did, and
            when. It does not include clinical details or internal system identifiers.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-[#E6EAF2] bg-[#F8FAFC] px-4 py-3.5 sm:px-5">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#0C5FFC] ring-1 ring-[#E2E8F0]">
          <CalendarRange className="h-4 w-4" aria-hidden />
        </span>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex items-center gap-2">
            <Label
              htmlFor="access-from"
              className="shrink-0 text-sm font-medium text-[#475569]"
            >
              From
            </Label>
            <input
              id="access-from"
              type="date"
              data-testid="access-from"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-10 w-[11.5rem] rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0C5FFC] focus:ring-2 focus:ring-[#0C5FFC]/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <Label
              htmlFor="access-to"
              className="shrink-0 text-sm font-medium text-[#475569]"
            >
              To
            </Label>
            <input
              id="access-to"
              type="date"
              data-testid="access-to"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-10 w-[11.5rem] rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#0C5FFC] focus:ring-2 focus:ring-[#0C5FFC]/20"
            />
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#D7DEEA] bg-white p-6 text-sm text-[#64748B]">
          No access events in this date range.
        </p>
      ) : (
        <section
          className="overflow-hidden rounded-2xl border border-[#E6EAF2] bg-white shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]"
          aria-label="Access events"
        >
          <div className="flex items-center gap-2.5 border-b border-[#EEF2F7] px-5 py-4">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
              <UserRound className="h-4 w-4" aria-hidden />
            </span>
            <h2 className="text-base font-semibold text-[#0F172A]">Access activity</h2>
          </div>

          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Access events table">
            <table
              className="w-full min-w-[36rem] text-left text-sm"
              data-testid="access-report-table"
            >
              <thead className="bg-[#F8FAFC] text-[0.6875rem] uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-5 py-3 font-semibold">ID</th>
                  <th className="px-5 py-3 font-semibold">Who</th>
                  <th className="px-5 py-3 font-semibold">Role</th>
                  <th className="px-5 py-3 font-semibold">Action</th>
                  <th className="px-5 py-3 font-semibold">When</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row, idx) => {
                  const absoluteIndex = (currentPage - 1) * PAGE_SIZE + idx;
                  return (
                    <tr
                      key={`${row.at}-${row.actorDisplayName}-${absoluteIndex}`}
                      className="border-t border-[#EEF2F7]"
                      data-testid="access-report-row"
                      data-report-id={reportDisplayId(absoluteIndex)}
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#0C5FFC]">
                        {reportDisplayId(absoluteIndex)}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-[#0F172A]">
                        {row.actorDisplayName}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.6875rem] font-semibold ring-1 ring-inset",
                            roleTone(row.actorRole),
                          )}
                        >
                          {roleLabel(row.actorRole)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-[#0F172A]">{row.action}</td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-[#64748B]">
                        {formatWhen(row.at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EAF2] px-5 py-3.5 text-sm text-[#64748B]">
            <p data-testid="access-report-page-summary">
              Showing {pageStart}–{pageEnd} of {rows.length}{" "}
              {rows.length === 1 ? "event" : "events"}
            </p>
            {showPagination ? (
              <div className="flex items-center gap-2" data-testid="access-report-pagination">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#0F172A] disabled:text-[#94A3B8] disabled:opacity-60"
                >
                  ‹
                </button>
                <p
                  className="min-w-[5.5rem] text-center text-sm font-medium text-[#0F172A]"
                  data-testid="access-report-page"
                  aria-live="polite"
                >
                  {currentPage} – {totalPages}
                </p>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#0F172A] disabled:text-[#94A3B8] disabled:opacity-60"
                >
                  ›
                </button>
              </div>
            ) : null}
          </div>
        </section>
      )}
    </div>
  );
}
