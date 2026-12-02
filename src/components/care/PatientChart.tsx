"use client";

import { CalendarDays, FileText, NotebookPen, ClipboardList, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ChartDocumentsPanel } from "@/components/care/ChartDocumentsPanel";
import { ChartIntakePanel } from "@/components/care/ChartIntakePanel";
import { ChartNotesPanel } from "@/components/care/ChartNotesPanel";
import {
  EmergencyAccessBanner,
  type EmergencyGrantInfo,
} from "@/components/care/EmergencyAccessBanner";
import { visitTypeLabel } from "@/lib/appointment-actions";
import { CLINICIAN_CHART_KEYS } from "@/lib/chart-keys";
import { cn } from "@/lib/utils";

export type ClinicianChart = {
  patient: {
    id: string;
    mrn: string;
    legalName: string;
    dateOfBirth: string;
    phone: string | null;
    email: string | null;
    address: unknown;
    insuranceMemberIdLast4: string | null;
    status: string;
    version: number;
  };
  appointments: Array<{
    id: string;
    scheduledAt: string;
    status: string;
    visitType: string;
    clinicianId: string;
  }>;
  intakes: Array<{
    id: string;
    versionNo: number;
    status: string;
    supersedesId: string | null;
    submittedAt: string | null;
    clinical: unknown;
  }>;
  documents: Array<{
    id: string;
    category: string;
    mimeType: string;
    sizeBytes: number;
    scanStatus: string;
    sharedWithPatient: boolean;
    createdAt: string;
    integrityFailed?: boolean;
  }>;
  notes: Array<{
    id: string;
    authorId: string;
    amendsId: string | null;
    body: string;
    createdAt: string;
  }>;
  /** false when care-team access; grant info when emergency (H27). */
  emergency: false | EmergencyGrantInfo;
};

const TABS = ["Summary", "Appointments", "Intake", "Documents", "Notes"] as const;
type Tab = (typeof TABS)[number];

const TAB_ICON: Record<Tab, ReactNode> = {
  Summary: <UserRound className="h-3.5 w-3.5" aria-hidden />,
  Appointments: <CalendarDays className="h-3.5 w-3.5" aria-hidden />,
  Intake: <ClipboardList className="h-3.5 w-3.5" aria-hidden />,
  Documents: <FileText className="h-3.5 w-3.5" aria-hidden />,
  Notes: <NotebookPen className="h-3.5 w-3.5" aria-hidden />,
};

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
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

function asAddress(value: unknown): string {
  if (!value || typeof value !== "object") return "—";
  const v = value as Record<string, unknown>;
  const parts = [v.line1, v.city, v.country].filter((p) => typeof p === "string");
  return parts.length ? parts.join(", ") : "—";
}

function statusTone(status: string): string {
  const s = status.toUpperCase();
  if (s === "SCHEDULED" || s === "CHECKED_IN" || s === "COMPLETED" || s === "REVIEWED") {
    return "bg-[#ECFDF5] text-[#047857] ring-[#A7F3D0]";
  }
  if (s === "CANCELLED" || s === "NO_SHOW") {
    return "bg-[#FEF2F2] text-[#B91C1C] ring-[#FECACA]";
  }
  if (s === "REQUESTED" || s === "DRAFT" || s === "SUBMITTED") {
    return "bg-[#FFFBEB] text-[#B45309] ring-[#FDE68A]";
  }
  return "bg-[#E8F1FF] text-[#0C5FFC] ring-[#BFDBFE]";
}

type PatientChartProps = {
  chart: ClinicianChart;
  /** From server policy + vendor gate (H26). */
  allowedActions?: string[];
  actorDisplayName?: string;
};

/**
 * Clinician chart — clinician DTO keys only; PHI blocks use data-phi (H23).
 * Intake review/amend + notes (H24) + AI summary (H26).
 */
export function PatientChart({
  chart,
  allowedActions = [],
  actorDisplayName = "",
}: PatientChartProps) {
  const [tab, setTab] = useState<Tab>("Summary");
  const keys = Object.keys(chart).sort();

  return (
    <div
      className="space-y-5"
      data-testid="patient-chart"
      data-chart-keys={keys.join(",")}
    >
      <EmergencyAccessBanner emergency={chart.emergency} />

      <div
        className="overflow-x-auto rounded-2xl border border-[#E6EAF2] bg-white p-1.5 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]"
        role="tablist"
        aria-label="Chart sections"
      >
        <div className="flex min-w-max gap-1">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              data-testid={`chart-tab-${t.toLowerCase()}`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-sm font-medium transition-colors",
                tab === t
                  ? "bg-[#0C5FFC] text-white shadow-[0_1px_2px_rgba(12,95,252,0.35)]"
                  : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]",
              )}
              onClick={() => setTab(t)}
            >
              {TAB_ICON[t]}
              {t}
            </button>
          ))}
        </div>
      </div>

      {tab === "Summary" ? (
        <section
          className="space-y-5 rounded-2xl border border-[#E6EAF2] bg-white p-5 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] sm:p-6"
          data-testid="chart-summary"
          data-phi
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
              <UserRound className="h-4 w-4" aria-hidden />
            </span>
            <h2 className="text-base font-semibold text-[#0F172A]">Demographics</h2>
          </div>

          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              { label: "Legal name", value: chart.patient.legalName },
              { label: "MRN", value: chart.patient.mrn, mono: true },
              { label: "Date of birth", value: chart.patient.dateOfBirth },
              { label: "Phone", value: chart.patient.phone ?? "—" },
              { label: "Email", value: chart.patient.email ?? "—" },
              { label: "Address", value: asAddress(chart.patient.address) },
              {
                label: "Insurance",
                value: chart.patient.insuranceMemberIdLast4
                  ? `•••• ${chart.patient.insuranceMemberIdLast4}`
                  : "Not on file",
              },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-[12px] border border-[#EEF2F7] bg-[#F8FAFC] px-4 py-3"
              >
                <dt className="text-[0.75rem] font-medium text-[#64748B]">{row.label}</dt>
                <dd
                  className={cn(
                    "mt-1 text-sm font-medium text-[#0F172A]",
                    row.mono && "[font-family:var(--font-home-mono),monospace]",
                  )}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {tab === "Appointments" ? (
        <section
          className="overflow-hidden rounded-2xl border border-[#E6EAF2] bg-white shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]"
          data-testid="chart-appointments"
          data-phi
        >
          <div className="flex items-center gap-2.5 border-b border-[#EEF2F7] px-5 py-4">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
              <CalendarDays className="h-4 w-4" aria-hidden />
            </span>
            <h2 className="text-base font-semibold text-[#0F172A]">Appointments</h2>
          </div>
          {chart.appointments.length === 0 ? (
            <p className="px-5 py-8 text-sm text-[#64748B]">No appointments.</p>
          ) : (
            <ul className="divide-y divide-[#EEF2F7]">
              {chart.appointments.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm"
                >
                  <div>
                    <p className="font-medium text-[#0F172A]">{formatWhen(a.scheduledAt)}</p>
                    <p className="mt-0.5 text-xs text-[#64748B]">{visitTypeLabel(a.visitType)}</p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.6875rem] font-semibold ring-1 ring-inset",
                      statusTone(a.status),
                    )}
                  >
                    {a.status.replaceAll("_", " ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "Intake" ? (
        <section
          className="space-y-3 rounded-2xl border border-[#E6EAF2] bg-white p-5 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] sm:p-6"
          data-testid="chart-intake"
          data-phi
        >
          <ChartIntakePanel
            intakes={chart.intakes}
            allowedActions={allowedActions}
            actorDisplayName={actorDisplayName}
          />
        </section>
      ) : null}

      {tab === "Documents" ? (
        <section
          className="space-y-2 rounded-2xl border border-[#E6EAF2] bg-white p-5 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] sm:p-6"
          data-testid="chart-documents"
          data-phi
        >
          <ChartDocumentsPanel documents={chart.documents} />
        </section>
      ) : null}

      {tab === "Notes" ? (
        <section
          className="space-y-3 rounded-2xl border border-[#E6EAF2] bg-white p-5 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] sm:p-6"
          data-testid="chart-notes"
          data-phi
        >
          <ChartNotesPanel patientId={chart.patient.id} notes={chart.notes} />
        </section>
      ) : null}
    </div>
  );
}

/** Exported for H23-T3 / tests — same keys as the server chart DTO. */
export { CLINICIAN_CHART_KEYS };
