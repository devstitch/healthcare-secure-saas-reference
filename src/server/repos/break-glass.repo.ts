import "server-only";

/**
 * Week 1 admin break-glass is retired (ADR-007). The grant table is gone.
 * Callers still ask for a context object; it is always inactive.
 */
export async function activeFor(
  user: { id: string; role: string },
  caseId: string,
): Promise<{ activeBreakGlass: false }> {
  void user;
  void caseId;
  return { activeBreakGlass: false };
}

export async function endExpiredOnce(
  caseId: string,
  adminId: string,
  requestId: string,
): Promise<void> {
  void caseId;
  void adminId;
  void requestId;
}
