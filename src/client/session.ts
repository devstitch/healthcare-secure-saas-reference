export type SessionRole = "PATIENT" | "FRONT_DESK" | "CLINICIAN" | "ADMIN" | "PRIVACY_OFFICER";

export type SessionUser = {
  id: string;
  role: SessionRole;
  email?: string;
};

export type SessionStatus = "loading" | "authenticated" | "unauthenticated";

/** UX home routes only — API still enforces access. */
export function homeForRole(role: SessionRole): string {
  switch (role) {
    case "CLINICIAN":
      return "/review";
    case "ADMIN":
      return "/admin";
    case "FRONT_DESK":
    case "PRIVACY_OFFICER":
      return "/";
    case "PATIENT":
      return "/cases";
  }
}

export const IDLE_WARN_MS = 28 * 60 * 1000;
export const IDLE_EXPIRE_MS = 30 * 60 * 1000;
