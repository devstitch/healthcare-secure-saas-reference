/**
 * Privacy/security alert rules (J27). No PHI in output.
 *
 *   npx tsx --conditions=react-server scripts/alerts.ts
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { verifyAuditChain } from "../src/server/audit/verify";
import { endExpiredGrants } from "../src/server/audit/emergency-end";
import { flagOverdueEmergencyReviews } from "../src/server/audit/emergency-review-overdue";

async function main() {
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
  });

  try {
    const now = new Date();
    const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const tenMinAgo = new Date(now.getTime() - 10 * 60 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const fired: string[] = [];

    // FH-09: close every expired emergency grant on schedule (EMERGENCY_ACCESS_ENDED, once each).
    const endedGrants = await endExpiredGrants(now);

    // D-08: every emergency grant must be reviewed by the privacy officer within 72 hours.
    const overdueReviews = await flagOverdueEmergencyReviews(now);
    if (overdueReviews > 0) fired.push("EMERGENCY_REVIEW_OVERDUE");

    const views = await prisma.auditEvent.groupBy({
      by: ["actorId"],
      where: {
        action: "PHI_VIEWED",
        at: { gte: hourAgo },
        actorId: { not: null },
      },
      _count: { patientId: true },
    });

    // Distinct patients per actor — approximate via raw query
    const actors = await prisma.auditEvent.findMany({
      where: { action: "PHI_VIEWED", at: { gte: hourAgo }, actorId: { not: null } },
      select: { actorId: true, patientId: true },
    });
    const byActor = new Map<string, Set<string>>();
    for (const row of actors) {
      if (!row.actorId || !row.patientId) continue;
      const set = byActor.get(row.actorId) ?? new Set();
      set.add(row.patientId);
      byActor.set(row.actorId, set);
    }
    for (const [actorId, patients] of byActor) {
      if (patients.size > 30) {
        await prisma.alertEvent.create({
          data: {
            id: randomUUID(),
            rule: "PHI_VIEWED_BURST",
            actorId,
            detail: `distinctPatients=${patients.size}`,
          },
        });
        fired.push("PHI_VIEWED_BURST");
      }
    }
    void views;

    const emergencies = await prisma.auditEvent.groupBy({
      by: ["actorId"],
      where: {
        action: "EMERGENCY_ACCESS_STARTED",
        at: { gte: weekAgo },
        actorId: { not: null },
      },
      _count: { _all: true },
    });
    for (const row of emergencies) {
      if ((row._count._all ?? 0) > 2 && row.actorId) {
        await prisma.alertEvent.create({
          data: {
            id: randomUUID(),
            rule: "EMERGENCY_WEEKLY",
            actorId: row.actorId,
            detail: `count=${row._count._all}`,
          },
        });
        fired.push("EMERGENCY_WEEKLY");
      }
    }

    const denies = await prisma.auditEvent.groupBy({
      by: ["actorId"],
      where: {
        action: "ACCESS_DENIED",
        at: { gte: tenMinAgo },
        actorId: { not: null },
      },
      _count: { _all: true },
    });
    for (const row of denies) {
      if ((row._count._all ?? 0) > 10 && row.actorId) {
        await prisma.alertEvent.create({
          data: {
            id: randomUUID(),
            rule: "ACCESS_DENIED_BURST",
            actorId: row.actorId,
            detail: `count=${row._count._all}`,
          },
        });
        fired.push("ACCESS_DENIED_BURST");
      }
    }

    const chain = await verifyAuditChain(prisma);
    if (!chain.ok) {
      await prisma.alertEvent.create({
        data: {
          id: randomUUID(),
          rule: "AUDIT_CHAIN_BROKEN",
          detail: `brokenId=${chain.brokenId ?? "unknown"}`,
        },
      });
      fired.push("AUDIT_CHAIN_BROKEN");
    }

    console.log(JSON.stringify({ ok: true, fired, endedGrants }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : "alerts failed");
  process.exitCode = 1;
});
