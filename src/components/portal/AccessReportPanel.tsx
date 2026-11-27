"use client";

import { useMemo, useState } from "react";
import type { AccessReportRow } from "@/client/api/healthcare";
import { Label } from "@/components/ui/label";

type Props = {
  initial: AccessReportRow[];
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

/**
 * Patient access report — role, display name, friendly action, date only (H20 / HC-26).
 * No internal IDs or clinical content.
 */
export function AccessReportPanel({ initial }: Props) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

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

  return (
    <div className="space-y-6" data-testid="access-report-panel">
      <p className="text-sm text-[var(--sf-muted)]" data-testid="access-report-explainer">
        This list shows who accessed your care record — staff role, name, what they did, and when.
        It does not include clinical details or internal system identifiers.
      </p>

      <div className="flex flex-wrap gap-4 rounded-xl border border-[var(--sf-border)] bg-white p-4">
        <div className="space-y-1">
          <Label htmlFor="access-from">From</Label>
          <input
            id="access-from"
            type="date"
            data-testid="access-from"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="h-10 rounded-md border border-[var(--sf-border)] bg-white px-3 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="access-to">To</Label>
          <input
            id="access-to"
            type="date"
            data-testid="access-to"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="h-10 rounded-md border border-[var(--sf-border)] bg-white px-3 text-sm"
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--sf-border)] bg-white p-6 text-sm text-[var(--sf-muted)]">
          No access events in this date range.
        </p>
      ) : (
        <div
          className="overflow-x-auto rounded-xl border border-[var(--sf-border)] bg-white"
          tabIndex={0}
          role="region"
          aria-label="Access events"
        >
          <table
            className="w-full min-w-[32rem] text-left text-sm"
            data-testid="access-report-table"
          >
            <thead className="border-b border-[var(--sf-border)] text-xs uppercase tracking-wide text-[var(--sf-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Who</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">When</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr
                  key={`${row.at}-${row.actorDisplayName}-${idx}`}
                  className="border-b border-[var(--sf-border)] last:border-0"
                  data-testid="access-report-row"
                >
                  <td className="px-4 py-3 text-[var(--sf-ink)]">{row.actorDisplayName}</td>
                  <td className="px-4 py-3 text-[var(--sf-ink)]">{roleLabel(row.actorRole)}</td>
                  <td className="px-4 py-3 text-[var(--sf-ink)]">{row.action}</td>
                  <td className="px-4 py-3 text-[var(--sf-muted)]">{formatWhen(row.at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
