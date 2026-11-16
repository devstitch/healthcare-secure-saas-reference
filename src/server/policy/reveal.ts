import "server-only";

import { can } from "./can";
import type { PolicyCase, PolicyCtx, PolicyUser } from "./types";

export type RevealField = "nationalId" | "phone" | "address";
export type RevealMode = "FULL" | "LAST4" | "DENY";

/**
 * docs/06 §3/§5 reveal matrix. Pure.
 *  - FULL:  `case:reveal` (assigned TEAM, or ADMIN with active break-glass).
 *  - LAST4: the owning customer, nationalId only ("own, last-4 only"; no full reveal).
 *  - DENY:  everything else (→ audited 403; the caller has already passed `case:read`).
 */
export function revealModeFor(
  user: PolicyUser,
  c: PolicyCase,
  field: RevealField,
  ctx?: PolicyCtx,
): RevealMode {
  if (can(user, "case:reveal", c, ctx)) return "FULL";
  const ownerCanRead = user.role === "CUSTOMER" && can(user, "case:read", c, ctx);
  if (ownerCanRead && field === "nationalId") return "LAST4";
  return "DENY";
}
