"use client";

import { useEffect, useState } from "react";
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
    dateStyle: "medium",
    timeStyle: "short",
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
            Access report
          </h1>
          {patientLabel ? (
            <p className="mt-1 text-sm text-[var(--sf-muted)]" data-testid="privacy-report-patient">
              {patientLabel}
            </p>
          ) : (
            <p className="mt-1 text-sm text-[var(--sf-muted)]">
              Who accessed this patient record and when.
            </p>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          data-testid="privacy-report-export"
          disabled={exporting || loading}
          onClick={() => void downloadCsv()}
        >
          {exporting ? "Exporting…" : "Export CSV"}
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-[var(--sf-muted)]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--sf-border)] bg-white p-6 text-sm text-[var(--sf-muted)]">
          No access events for this patient.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--sf-border)] bg-white">
          <table className="w-full min-w-[36rem] text-left text-sm" data-testid="privacy-report-table">
            <thead className="border-b border-[var(--sf-border)] text-xs uppercase tracking-wide text-[var(--sf-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">When</th>
                <th className="px-4 py-3 font-medium">Who</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Flags</th>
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
                      "border-b border-[var(--sf-border)] last:border-0",
                      denied && "bg-red-50",
                      row.emergency && !denied && "bg-amber-50",
                    )}
                  >
                    <td className="px-4 py-3 text-[var(--sf-muted)]">{formatWhen(row.at)}</td>
                    <td className="px-4 py-3">{row.actorDisplayName}</td>
                    <td className="px-4 py-3">{row.actorRole.replaceAll("_", " ")}</td>
                    <td className="px-4 py-3">{friendlyAuditAction(row.action)}</td>
                    <td className="px-4 py-3">
                      {row.emergency ? (
                        <span
                          className="rounded-md bg-amber-200/80 px-2 py-0.5 text-xs font-medium"
                          aria-label="Emergency access event"
                        >
                          Emergency
                        </span>
                      ) : denied ? (
                        <span
                          className="rounded-md bg-red-200/80 px-2 py-0.5 text-xs font-medium"
                          aria-label="Denied access"
                        >
                          Denied
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--sf-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
