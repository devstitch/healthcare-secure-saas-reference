/**
 * Safe document titles — never include names, emails, MRNs, DOBs, or raw UUIDs as the
 * primary human label (R22 / HC-25). Product sections only.
 */
export function pageTitle(section: string): string {
  const clean = section.trim();
  return clean ? `${clean} · SecureFlow` : "SecureFlow";
}

/** Fixed titles for healthcare screens (H16-T3 / HC-25). */
export const HEALTHCARE_PAGE_TITLES = {
  portal: pageTitle("My care"),
  portalProfile: pageTitle("My profile"),
  portalAppointments: pageTitle("Appointments"),
  portalIntake: pageTitle("Intake"),
  portalDocuments: pageTitle("Documents"),
  portalAccessReport: pageTitle("Access report"),
  desk: pageTitle("Front desk"),
  deskPatients: pageTitle("Patients"),
  deskPatient: pageTitle("Patient"),
  deskRegister: pageTitle("Register patient"),
  deskSchedule: pageTitle("Schedule"),
  care: pageTitle("My patients"),
  chart: pageTitle("Patient chart"),
  intakeReview: pageTitle("Intake review"),
  emergency: pageTitle("Emergency access"),
  admin: pageTitle("Administration"),
  adminUsers: pageTitle("Users"),
  adminAudit: pageTitle("Audit log"),
  adminCareTeam: pageTitle("Care team"),
  privacy: pageTitle("Privacy"),
  privacyAudit: pageTitle("Audit explorer"),
  privacyAccessReport: pageTitle("Access report"),
  privacyEmergency: pageTitle("Emergency review"),
  mfa: pageTitle("Multi-factor authentication"),
  login: pageTitle("Sign in"),
} as const;

