"use client";

import { useEffect, useState } from "react";
import { Download, History } from "lucide-react";
import { ApiError } from "@/client/api";
import {
  getPrivacyAccessReport,
  privacyAccessReportCsvUrl,
  type PrivacyAccessReportRow,
} from "@/client/api/healthcare";
import { Button } from "@/components/ui/button";
import { friendlyAuditAction } from "@/lib/privacy-audit-labels";
import { cn } from "@/lib/utils";

type Props = {
  patientId: string;
  patientLabel?: string;
};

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

/**
 * Full patient access report for privacy officer + server-side CSV export (H29).
 */
export function PrivacyAccessReport({ patientId, patientLabel }: Props) {
  const [rows, setRows] = useState<PrivacyAccessReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getPrivacyAccessReport(patientId);
        if (!cancelled) setRows(data);
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Something went wrong");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [patientId]);

  async function downloadCsv() {
    setExporting(true);
    setError(null);
    try {
      const res = await fetch(privacyAccessReportCsvUrl(patientId), {
        credentials: "same-origin",
        headers: { Accept: "text/csv" },
      });
      if (!res.ok) {
        throw new Error("export_failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "access-report.csv";
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Could not export CSV.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="privacy-access-report">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0C5FFC] text-white shadow-[0_8px_20px_-10px_rgba(12,95,252,0.8)]">
            <History className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
              Access report
            </h1>
            {patientLabel ? (
              <p className="mt-1.5 text-sm text-[#64748B]" data-testid="privacy-report-patient">
                {patientLabel}
              </p>
            ) : (
              <p className="mt-1.5 text-sm text-[#64748B]">
                Who accessed this patient record and when.
              </p>
            )}
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          data-testid="privacy-report-export"
          disabled={exporting || loading}
          onClick={() => void downloadCsv()}
          className="h-10 gap-2 rounded-[10px] border-[#E2E8F0]"
        >
          <Download className="h-4 w-4" aria-hidden />
          {exporting ? "Exporting…" : "Export CSV"}
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-[#B91C1C]" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-[#64748B]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#D7DEEA] bg-white p-6 text-sm text-[#64748B]">
          No access events for this patient.
        </p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E6EAF2] bg-white shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]">
          <div className="overflow-x-auto">
            <table
              className="w-full min-w-[36rem] text-left text-sm"
              data-testid="privacy-report-table"
            >
              <thead className="bg-[#F8FAFC] text-[0.6875rem] uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-5 py-3 font-semibold">When</th>
                  <th className="px-5 py-3 font-semibold">Who</th>
                  <th className="px-5 py-3 font-semibold">Role</th>
                  <th className="px-5 py-3 font-semibold">Action</th>
                  <th className="px-5 py-3 font-semibold">Flags</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => {
                  const denied = row.outcome === "DENY";
                  return (
                    <tr
                      key={`${row.at}-${row.actorDisplayName}-${idx}`}
                      data-testid="privacy-report-row"
                      className={cn(
                        "border-t border-[#EEF2F7]",
                        denied && "bg-[#FEF2F2]",
                        row.emergency && !denied && "bg-[#FFFBEB]",
                      )}
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-[#64748B]">
                        {formatWhen(row.at)}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-[#0F172A]">
                        {row.actorDisplayName}
                      </td>
                      <td className="px-5 py-3.5 text-[#0F172A]">
                        {row.actorRole.replaceAll("_", " ")}
                      </td>
                      <td className="px-5 py-3.5 text-[#0F172A]">
                        {friendlyAuditAction(row.action)}
                      </td>
                      <td className="px-5 py-3.5">
                        {row.emergency ? (
                          <span
                            className="inline-flex rounded-full bg-[#FDE68A] px-2.5 py-0.5 text-[0.6875rem] font-semibold text-[#92400E]"
                            aria-label="Emergency access event"
                          >
                            Emergency
                          </span>
                        ) : denied ? (
                          <span
                            className="inline-flex rounded-full bg-[#FECACA] px-2.5 py-0.5 text-[0.6875rem] font-semibold text-[#991B1B]"
                            aria-label="Denied access"
                          >
                            Denied
                          </span>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
