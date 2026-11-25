import "server-only";

import { allowedTransitionsFor } from "./transitions";
import type { Action, PolicyCase, PolicyCtx, PolicyUser } from "./types";

const EDITABLE_STATUSES: readonly string[] = ["DRAFT", "INFO_REQUESTED"];

const isOwner = (u: PolicyUser, c: PolicyCase) => u.role === "PATIENT" && c.ownerId === u.id;
const isAssignee = (u: PolicyUser, c: PolicyCase) => u.role === "CLINICIAN" && c.assignedToId === u.id;

/**
 * Central authorization decision (docs/06 §4). Pure: no DB, no I/O.
 * Case-scoped actions require `c`; without it they are denied. Unknown actions are denied.
 */
export function can(user: PolicyUser, action: Action, c?: PolicyCase, ctx?: PolicyCtx): boolean {
  void ctx; // Week 1 break-glass context is ignored (ADR-007).
  switch (action) {
    // Collection / role-level actions (lists are scoped by the query, not by this check).
    case "case:list":
      return true;
    case "case:create":
      return user.role === "PATIENT";
    // Week 1 case assignment/closing is retired (docs/10 §2, ADR-006/007): nobody may do it.
    case "case:assign":
    case "case:close":
      return false;
    case "user:manage":
    case "audit:read":
      return user.role === "ADMIN";
    case "breakglass:start":
      return false;

    // Resource-scoped actions.
    // Retired Week 1 case data (FE review FH-01): only the owning patient or the assigned
    // clinician. Front desk, admin and privacy officer never read Week 1 case PII.
    case "case:read":
      return !!c && (isOwner(user, c) || isAssignee(user, c));

    case "case:update":
    case "document:upload":
      return !!c && isOwner(user, c) && EDITABLE_STATUSES.includes(c.status);

    case "case:submit":
      return !!c && isOwner(user, c) && c.status === "DRAFT";

    case "document:download":
      return (
        !!c &&
        (isOwner(user, c) || isAssignee(user, c))
      );

    case "case:reveal":
      return !!c && isAssignee(user, c);

    case "case:note":
      return !!c && isAssignee(user, c);

    // The concrete target is decided by canTransition(); here: "may move this case somewhere".
    case "case:transition":
      return !!c && allowedTransitionsFor(user, c).length > 0;

    default:
      return false; // deny by default
  }
}
