/** Admin security-events view — exclude PHI access actions (H28 / docs/healthcare/04). */
export const ADMIN_SECURITY_AUDIT_ACTIONS = [
  "AUTH_LOGIN_SUCCESS",
  "AUTH_LOGIN_FAILURE",
  "AUTH_LOGOUT",
  "AUTH_SESSION_EXPIRED",
  "USER_REGISTERED",
  "USER_ROLE_CHANGED",
  "USER_DEACTIVATED",
  "MFA_ENROLLED",
  "MFA_CHALLENGE_FAILED",
  "MFA_RESET",
  "STEP_UP_SUCCESS",
  "ACCESS_DENIED",
  "CARE_TEAM_ASSIGNED",
  "CARE_TEAM_REMOVED",
  "LEGAL_HOLD_SET",
  "LEGAL_HOLD_RELEASED",
] as const;

export type AdminSecurityAuditAction = (typeof ADMIN_SECURITY_AUDIT_ACTIONS)[number];

export function isAdminSecurityAuditAction(action: string): boolean {
  return (ADMIN_SECURITY_AUDIT_ACTIONS as readonly string[]).includes(action);
}
