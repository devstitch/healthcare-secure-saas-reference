/** Rows that need visual + accessible emphasis in the audit viewer. */
export function isHighlightedAuditAction(action: string): boolean {
  return action === "ACCESS_DENIED" || action.startsWith("BREAK_GLASS_");
}

export function auditHighlightLabel(action: string): string | null {
  if (action === "ACCESS_DENIED") return "Access denied";
  if (action === "BREAK_GLASS_STARTED") return "Break-glass started";
  if (action === "BREAK_GLASS_ENDED") return "Break-glass ended";
  if (action.startsWith("BREAK_GLASS_")) return "Break-glass event";
  return null;
}
