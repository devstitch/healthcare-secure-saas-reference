/**
 * Front-desk appointment actions derived from the state machine
 * (docs/healthcare/13, appointment-transitions). UI only — API enforces.
 */
export type DeskAppointmentAction = "SCHEDULE" | "CHECK_IN" | "CANCEL" | "NO_SHOW";

export function deskAppointmentAllowedActions(status: string): DeskAppointmentAction[] {
  switch (status) {
    case "REQUESTED":
      return ["SCHEDULE", "CANCEL"];
    case "SCHEDULED":
      return ["CHECK_IN", "CANCEL", "NO_SHOW"];
    default:
      return [];
  }
}

export function deskCanReschedule(status: string): boolean {
  return status === "REQUESTED" || status === "SCHEDULED";
}

export const VISIT_TYPE_LABELS: Record<string, string> = {
  NEW_PATIENT: "New patient",
  FOLLOW_UP: "Follow-up",
  ANNUAL_CHECK: "Annual check",
  CONSULTATION: "Consultation",
};

export function visitTypeLabel(code: string | undefined): string {
  if (!code) return "—";
  const known = Object.entries(VISIT_TYPE_LABELS).find(([key]) => key === code);
  return known?.[1] ?? code.replaceAll("_", " ");
}
