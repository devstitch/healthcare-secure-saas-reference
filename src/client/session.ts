export type SessionRole = "CUSTOMER" | "TEAM" | "ADMIN";

export type SessionUser = {
  id: string;
  role: SessionRole;
  email?: string;
};

export type SessionStatus = "loading" | "authenticated" | "unauthenticated";

/** UX home routes only — API still enforces access. */
export function homeForRole(role: SessionRole): string {
  switch (role) {
    case "TEAM":
      return "/review";
    case "ADMIN":
      return "/admin";
    case "CUSTOMER":
    default:
      return "/cases";
  }
}

export const IDLE_WARN_MS = 28 * 60 * 1000;
export const IDLE_EXPIRE_MS = 30 * 60 * 1000;
