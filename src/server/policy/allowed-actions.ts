import "server-only";

import { can } from "./can";
import { allowedTransitionsFor } from "./transitions";
import type { PolicyCase, PolicyCtx, PolicyUser, Status } from "./types";

export type AllowedAction =
  | "update"
  | "upload"
  | "submit"
  | "reveal"
  | "download"
  | "assign"
  | "close"
  | `transition:${Status}`;

/**
 * Actions the UI may offer for this case (docs/06 §4, docs/10 §3). Derived only from can() and
 * the transition table — the frontend never re-implements rules.
 * `submit` and `close` stand in for the transitions to SUBMITTED / CLOSED.
 */
export function allowedActionsFor(
  user: PolicyUser,
  c: PolicyCase,
  ctx?: PolicyCtx,
): AllowedAction[] {
  const out: AllowedAction[] = [];
  if (can(user, "case:update", c, ctx)) out.push("update");
  if (can(user, "document:upload", c, ctx)) out.push("upload");
  if (can(user, "case:submit", c, ctx)) out.push("submit");
  if (can(user, "case:reveal", c, ctx)) out.push("reveal");
  if (can(user, "document:download", c, ctx)) out.push("download");
  for (const to of allowedTransitionsFor(user, c)) {
    if (to !== "SUBMITTED" && to !== "CLOSED") out.push(`transition:${to}`);
  }
  if (can(user, "case:assign", c, ctx)) out.push("assign");
  if (can(user, "case:close", c, ctx) && allowedTransitionsFor(user, c).includes("CLOSED")) {
    out.push("close");
  }
  return out;
}
