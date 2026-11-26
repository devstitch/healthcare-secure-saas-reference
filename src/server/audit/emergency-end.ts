import "server-only";

import { write } from "@/server/audit/audit";
import { AUDIT_CHAIN_LOCK_KEY } from "@/server/audit/canonical";
import { prisma } from "@/server/db/prisma";

/**
 * Records EMERGENCY_ACCESS_ENDED exactly once for every expired emergency grant (FH-09).
 *  - Every expired grant, reviewed or not (the end of access is a fact regardless of review).
 *  - Check-and-write happen in ONE transaction under the audit-chain advisory lock, so concurrent
 *    callers cannot both write it.
 * Called on the access path for the (user, patient) being checked, and by the scheduled
 * alerts job for everything, so a grant nobody touches is still closed on time.
 */
export async function endExpiredGrants(
  now = new Date(),
  scope: { userId?: string; patientId?: string } = {},
): Promise<number> {
  const expired = await prisma.emergencyAccessGrant.findMany({
    where: { expiresAt: { lte: now }, ...scope },
    select: { id: true, userId: true, patientId: true },
  });
  let ended = 0;
  for (const g of expired) {
    const wrote = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AUDIT_CHAIN_LOCK_KEY})`;
      const already = await tx.auditEvent.findFirst({
        where: { action: "EMERGENCY_ACCESS_ENDED", resourceId: g.id },
        select: { id: true },
      });
      if (already) return false;
      await write(tx, {
        actorId: g.userId,
        actorRole: "CLINICIAN",
        action: "EMERGENCY_ACCESS_ENDED",
        resourceType: "emergency_access",
        resourceId: g.id,
        patientId: g.patientId,
        outcome: "ALLOW",
        emergency: true,
        requestId: `expire-${g.id}`,
      });
      return true;
    });
    if (wrote) ended += 1;
  }
  return ended;
}
