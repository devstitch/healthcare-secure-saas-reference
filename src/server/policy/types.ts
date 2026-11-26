import "server-only";

/** Roles (docs/10 §5 `Role`). */
export const ROLES = ["PATIENT", "FRONT_DESK", "CLINICIAN", "ADMIN", "PRIVACY_OFFICER"] as const;
export type Role = (typeof ROLES)[number];

/** Case statuses (docs/10 §4). */
export const STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "IN_REVIEW",
  "INFO_REQUESTED",
  "APPROVED",
  "REJECTED",
  "CLOSED",
] as const;
export type Status = (typeof STATUSES)[number];

/** Action catalogue (docs/06 §2). */
export const ACTIONS = [
  "case:list",
  "case:read",
  "case:create",
  "case:update",
  "case:submit",
  "case:transition",
  "case:reveal",
  "case:note",
  "case:assign",
  "case:close",
  "document:upload",
  "document:download",
  "user:manage",
  "audit:read",
  "breakglass:start",
] as const;
export type Action = (typeof ACTIONS)[number];

/** The only user facts the policy needs — always taken from the server session. */
export interface PolicyUser {
  id: string;
  role: Role;
}

/** The only case facts the policy needs — always loaded from the DB. */
export interface PolicyCase {
  id: string;
  ownerId: string;
  assignedToId: string | null;
  status: Status;
}

/** Request-scoped context computed server-side. */
export interface PolicyCtx {
  activeBreakGlass: boolean;
  /** ISO expiry when an active grant exists (admin case detail banner). */
  breakGlassExpiresAt?: string;
  /** Grant reason when an active grant exists (admin case detail banner). */
  breakGlassReason?: string;
}
