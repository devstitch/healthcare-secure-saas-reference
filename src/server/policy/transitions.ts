import "server-only";

import type { PolicyCase, PolicyUser, Role, Status } from "./types";

/** Who, besides having the right role, must be related to the case. */
export type TransitionScope = "owner" | "assignee" | "any";

export interface TransitionRule {
  from: Status;
  to: Status;
  role: Role;
  scope: TransitionScope;
}

/** docs/10 §4 — the complete list of allowed transitions. Everything else is denied. */
export const TRANSITIONS: readonly TransitionRule[] = [
  { from: "DRAFT", to: "SUBMITTED", role: "PATIENT", scope: "owner" },
  { from: "SUBMITTED", to: "IN_REVIEW", role: "CLINICIAN", scope: "assignee" },
  { from: "IN_REVIEW", to: "INFO_REQUESTED", role: "CLINICIAN", scope: "assignee" },
  { from: "INFO_REQUESTED", to: "IN_REVIEW", role: "PATIENT", scope: "owner" },
  { from: "IN_REVIEW", to: "APPROVED", role: "CLINICIAN", scope: "assignee" },
  { from: "IN_REVIEW", to: "REJECTED", role: "CLINICIAN", scope: "assignee" },
  { from: "APPROVED", to: "CLOSED", role: "ADMIN", scope: "any" },
  { from: "REJECTED", to: "CLOSED", role: "ADMIN", scope: "any" },
  { from: "CLOSED", to: "IN_REVIEW", role: "ADMIN", scope: "any" },
];

export type TransitionDecision = "ALLOWED" | "ROLE_FORBIDDEN" | "INVALID_STATE";

function inScope(user: PolicyUser, c: PolicyCase, scope: TransitionScope): boolean {
  if (scope === "owner") return c.ownerId === user.id;
  if (scope === "assignee") return c.assignedToId === user.id;
  return true;
}

/**
 * Pure transition check.
 *  - ROLE_FORBIDDEN (→ 403): the user's role may never move a case to `to`, or the role is
 *    right for this (from,to) pair but the user is not the owner/assignee.
 *  - INVALID_STATE  (→ 409): the role could move cases to `to`, but not from the current status.
 */
export function canTransition(user: PolicyUser, c: PolicyCase, to: Status): TransitionDecision {
  const exact = TRANSITIONS.find((t) => t.from === c.status && t.to === to);
  if (exact) {
    return exact.role === user.role && inScope(user, c, exact.scope) ? "ALLOWED" : "ROLE_FORBIDDEN";
  }
  const roleCanTarget = TRANSITIONS.some((t) => t.to === to && t.role === user.role);
  return roleCanTarget ? "INVALID_STATE" : "ROLE_FORBIDDEN";
}

/** Target statuses the user may move this case to right now. */
export function allowedTransitionsFor(user: PolicyUser, c: PolicyCase): Status[] {
  return TRANSITIONS.filter(
    (t) => t.from === c.status && canTransition(user, c, t.to) === "ALLOWED",
  ).map((t) => t.to);
}
