export type SessionRole = "PATIENT" | "FRONT_DESK" | "CLINICIAN" | "ADMIN" | "PRIVACY_OFFICER";

export type SessionUser = {
  id: string;
  role: SessionRole;
  /** Header / account label — never use email in chrome (H16). */
  displayName: string;
  /** Present on /api/me for identity; do not render in titles or nav. */
  email?: string;
  /** From /api/me — drives idle warn/expire (H17 / HC-24). */
  idleTimeoutSeconds?: number;
};

export type SessionStatus = "loading" | "authenticated" | "unauthenticated";

/** UX home routes only — API still enforces access. */
export function homeForRole(role: SessionRole): string {
  switch (role) {
    case "CLINICIAN":
      return "/care";
    case "ADMIN":
      return "/admin";
    case "FRONT_DESK":
      return "/desk";
    case "PRIVACY_OFFICER":
      return "/privacy";
    case "PATIENT":
      return "/portal";
  }
}

/** Friendly role label for badges (no PHI). */
export function roleBadgeLabel(role: SessionRole): string {
  switch (role) {
    case "PATIENT":
      return "Patient";
    case "FRONT_DESK":
      return "Front desk";
    case "CLINICIAN":
      return "Clinician";
    case "ADMIN":
      return "Admin";
    case "PRIVACY_OFFICER":
      return "Privacy officer";
  }
}

export function isWorkforceSessionRole(role: SessionRole): boolean {
  return role !== "PATIENT";
}

/** Default patient idle (30 min) — overridden by idleTimeoutSeconds from /api/me. */
export const IDLE_WARN_MS = 28 * 60 * 1000;
export const IDLE_EXPIRE_MS = 30 * 60 * 1000;

/** Staff defaults when /api/me has not provided idleTimeoutSeconds yet. */
export const STAFF_IDLE_WARN_MS = 13 * 60 * 1000;
export const STAFF_IDLE_EXPIRE_MS = 15 * 60 * 1000;

/** Privacy blur after 2 minutes idle on staff screens (does not log out). */
export const PRIVACY_BLUR_MS = 2 * 60 * 1000;

/** Warn at timeout − 2 minutes; expire at timeout (H17-T5 / HC-24). */
export function idleTimersFromSeconds(idleTimeoutSeconds: number): {
  warnMs: number;
  expireMs: number;
} {
  const expireMs = Math.max(1, idleTimeoutSeconds) * 1000;
  const warnMs = Math.max(0, expireMs - 2 * 60 * 1000);
  return { warnMs, expireMs };
}

export function idleTimersForRole(
  role: SessionRole,
  idleTimeoutSeconds?: number,
): { warnMs: number; expireMs: number } {
  if (idleTimeoutSeconds != null && idleTimeoutSeconds > 0) {
    return idleTimersFromSeconds(idleTimeoutSeconds);
  }
  if (isWorkforceSessionRole(role)) {
    return { warnMs: STAFF_IDLE_WARN_MS, expireMs: STAFF_IDLE_EXPIRE_MS };
  }
  return { warnMs: IDLE_WARN_MS, expireMs: IDLE_EXPIRE_MS };
}
