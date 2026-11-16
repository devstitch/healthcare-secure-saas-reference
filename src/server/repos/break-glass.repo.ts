import "server-only";

import { prisma } from "@/server/db/prisma";
import { write } from "@/server/audit/audit";

export async function activeFor(
  user: { id: string; role: string },
  caseId: string,
): Promise<{ activeBreakGlass: boolean }> {
  if (user.role !== "ADMIN") return { activeBreakGlass: false };
  const now = new Date();
  const grants = await prisma.breakGlassGrant.findMany({
    where: { caseId, adminId: user.id, expiresAt: { gt: now } },
    orderBy: { createdAt: "desc" },
  });
  // Expire stale grants once (J13 will write BREAK_GLASS_ENDED).
  const expired = await prisma.breakGlassGrant.findMany({
    where: { caseId, adminId: user.id, expiresAt: { lte: now } },
  });
  void expired;
  return { activeBreakGlass: grants.length > 0 };
}

export async function endExpiredOnce(
  caseId: string,
  adminId: string,
  requestId: string,
): Promise<void> {
  const now = new Date();
  const expired = await prisma.breakGlassGrant.findMany({
    where: { caseId, adminId, expiresAt: { lte: now } },
  });
  for (const g of expired) {
    // Mark by deleting? Keep row; write END event idempotently via reason tag.
    const already = await prisma.auditEvent.findFirst({
      where: {
        action: "BREAK_GLASS_ENDED",
        resourceId: g.id,
      },
    });
    if (!already) {
      await prisma.$transaction(async (tx) => {
        await write(tx, {
          actorId: adminId,
          actorRole: "ADMIN",
          action: "BREAK_GLASS_ENDED",
          resourceType: "break_glass",
          resourceId: g.id,
          outcome: "ALLOW",
          requestId,
        });
      });
    }
  }
}
