"use client";

import { useState } from "react";
import { ChartDocumentsPanel } from "@/components/care/ChartDocumentsPanel";
import { ChartIntakePanel } from "@/components/care/ChartIntakePanel";
import { ChartNotesPanel } from "@/components/care/ChartNotesPanel";
import {
  EmergencyAccessBanner,
  type EmergencyGrantInfo,
} from "@/components/care/EmergencyAccessBanner";
import { visitTypeLabel } from "@/lib/appointment-actions";
import { CLINICIAN_CHART_KEYS } from "@/lib/chart-keys";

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

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(d);
}

function asAddress(value: unknown): string {
  if (!value || typeof value !== "object") return "—";
  const v = value as Record<string, unknown>;
  const parts = [v.line1, v.city, v.country].filter((p) => typeof p === "string");
  return parts.length ? parts.join(", ") : "—";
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
      className="space-y-4"
      data-testid="patient-chart"
      data-chart-keys={keys.join(",")}
    >
      <EmergencyAccessBanner emergency={chart.emergency} />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chart sections">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            data-testid={`chart-tab-${t.toLowerCase()}`}
            className={`rounded-md px-3 py-1.5 text-sm ${
              tab === t
                ? "bg-[var(--sf-ink)] text-white"
                : "bg-[var(--sf-border)]/40 text-[var(--sf-muted)]"
            }`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Summary" ? (
        <section
          className="space-y-3 rounded-xl border border-[var(--sf-border)] bg-white p-4 text-sm"
          data-testid="chart-summary"
          data-phi
        >
          <h2 className="font-semibold text-[var(--sf-ink)]">Demographics</h2>
          <dl className="grid gap-2">
            <div>
              <dt className="text-[var(--sf-muted)]">Legal name</dt>
              <dd className="font-medium">{chart.patient.legalName}</dd>
            </div>
            <div>
              <dt className="text-[var(--sf-muted)]">MRN</dt>
              <dd className="font-medium [font-family:var(--font-home-mono),monospace]">
                {chart.patient.mrn}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--sf-muted)]">Date of birth</dt>
              <dd className="font-medium">{chart.patient.dateOfBirth}</dd>
            </div>
            <div>
              <dt className="text-[var(--sf-muted)]">Phone</dt>
              <dd className="font-medium">{chart.patient.phone ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[var(--sf-muted)]">Email</dt>
              <dd className="font-medium">{chart.patient.email ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[var(--sf-muted)]">Address</dt>
              <dd className="font-medium">{asAddress(chart.patient.address)}</dd>
            </div>
            <div>
              <dt className="text-[var(--sf-muted)]">Insurance</dt>
              <dd className="font-medium">
                {chart.patient.insuranceMemberIdLast4
                  ? `•••• ${chart.patient.insuranceMemberIdLast4}`
                  : "Not on file"}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      {tab === "Appointments" ? (
        <section
          className="space-y-2 rounded-xl border border-[var(--sf-border)] bg-white p-4"
          data-testid="chart-appointments"
          data-phi
        >
          {chart.appointments.length === 0 ? (
            <p className="text-sm text-[var(--sf-muted)]">No appointments.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {chart.appointments.map((a) => (
                <li key={a.id} className="border-b border-[var(--sf-border)] pb-2 last:border-0">
                  {formatWhen(a.scheduledAt)} · {a.status.replaceAll("_", " ")} ·{" "}
                  {visitTypeLabel(a.visitType)}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "Intake" ? (
        <section
          className="space-y-3 rounded-xl border border-[var(--sf-border)] bg-white p-4 text-sm"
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
          className="space-y-2 rounded-xl border border-[var(--sf-border)] bg-white p-4"
          data-testid="chart-documents"
          data-phi
        >
          <ChartDocumentsPanel documents={chart.documents} />
        </section>
      ) : null}

      {tab === "Notes" ? (
        <section
          className="space-y-3 rounded-xl border border-[var(--sf-border)] bg-white p-4"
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
