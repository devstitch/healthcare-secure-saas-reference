import "server-only";

import { randomUUID } from "node:crypto";
import { prisma } from "@/server/db/prisma";

/** D-08: the privacy officer reviews every emergency grant within 72 hours of it starting. */
export const EMERGENCY_REVIEW_DEADLINE_MS = 72 * 60 * 60 * 1000;
export const EMERGENCY_REVIEW_OVERDUE_RULE = "EMERGENCY_REVIEW_OVERDUE";

/**
 * Raise one EMERGENCY_REVIEW_OVERDUE alert per grant still PENDING review past the deadline.
 * Idempotent: a grant that already has the alert is skipped, so the scheduled job can run as
 * often as it likes. The alert names the grant id and the clinician only — no PHI, no reason.
 * Returns the number of new alerts.
 */
export async function flagOverdueEmergencyReviews(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - EMERGENCY_REVIEW_DEADLINE_MS);
  const overdue = await prisma.emergencyAccessGrant.findMany({
    where: { reviewStatus: "PENDING", createdAt: { lte: cutoff } },
    select: { id: true, userId: true },
  });
  if (overdue.length === 0) return 0;

  const details = overdue.map((g) => `grantId=${g.id}`);
  const existing = await prisma.alertEvent.findMany({
    where: { rule: EMERGENCY_REVIEW_OVERDUE_RULE, detail: { in: details } },
    select: { detail: true },
  });
  const seen = new Set(existing.map((e) => e.detail));

  const fresh = overdue.filter((g) => !seen.has(`grantId=${g.id}`));
  if (fresh.length === 0) return 0;
  await prisma.alertEvent.createMany({
    data: fresh.map((g) => ({
      id: randomUUID(),
      rule: EMERGENCY_REVIEW_OVERDUE_RULE,
      actorId: g.userId,
      detail: `grantId=${g.id}`,
    })),
  });
  return fresh.length;
}
