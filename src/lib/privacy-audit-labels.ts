/** Friendly labels for privacy-officer audit explorer (H29 / HC-12). */
const LABELS: Record<string, string> = {
  PHI_VIEWED: "Record viewed",
  PHI_LISTED: "Records listed",
  PATIENT_SEARCHED: "Patient search",
  INSURANCE_REVEALED: "Insurance revealed",
  ACCESS_REPORT_VIEWED: "Access report viewed",
  ACCESS_DENIED: "Access denied",
  DOCUMENT_VIEWED: "Document viewed",
  DOCUMENT_DOWNLOADED: "Document downloaded",
  DOCUMENT_SHARED: "Document shared",
  DOCUMENT_UNSHARED: "Document unshared",
  DOCUMENT_UPLOADED: "Document uploaded",
  INTAKE_SUBMITTED: "Intake submitted",
  INTAKE_REVIEWED: "Intake reviewed",
  INTAKE_AMENDED: "Intake amended",
  NOTE_CREATED: "Clinical note created",
  NOTE_AMENDED: "Clinical note amended",
  APPOINTMENT_CREATED: "Appointment created",
  APPOINTMENT_CANCELLED: "Appointment cancelled",
  APPOINTMENT_CHECKED_IN: "Checked in",
  CARE_TEAM_ASSIGNED: "Care team assigned",
  CARE_TEAM_REMOVED: "Care team removed",
  EMERGENCY_ACCESS_GRANTED: "Emergency access granted",
  EMERGENCY_ACCESS_ENDED: "Emergency access ended",
  EMERGENCY_ACCESS_REVIEWED: "Emergency access reviewed",
  LEGAL_HOLD_SET: "Legal hold set",
  LEGAL_HOLD_CLEARED: "Legal hold cleared",
  AI_SUMMARY_REQUESTED: "AI summary requested",
  AI_SUMMARY_ACCEPTED: "AI summary accepted",
  AI_SUMMARY_REJECTED: "AI summary rejected",
  LOGIN_SUCCESS: "Sign-in",
  LOGIN_FAILURE: "Failed sign-in",
  LOGOUT: "Sign-out",
  MFA_ENROLLED: "MFA enrolled",
  MFA_RESET: "MFA reset",
  ROLE_CHANGED: "Role changed",
  USER_DEACTIVATED: "User deactivated",
};

export function friendlyAuditAction(action: string): string {
  const known = Object.entries(LABELS).find(([key]) => key === action);
  if (known) return known[1];
  return action.replaceAll("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}
