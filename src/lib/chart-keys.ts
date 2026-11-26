/** Clinician chart DTO top-level keys (H23 / HC chart contract). */
export const CLINICIAN_CHART_KEYS = [
  "patient",
  "appointments",
  "intakes",
  "documents",
  "notes",
  "emergency",
] as const;

export type ClinicianChartKey = (typeof CLINICIAN_CHART_KEYS)[number];
