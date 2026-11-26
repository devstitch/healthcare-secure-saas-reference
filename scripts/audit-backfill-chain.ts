/**
 * One-shot backfill of prevHash/hash for Week-1 audit rows (migrator role only).
 *
 *   npm run audit:backfill
 */
import { PrismaClient } from "@prisma/client";
import { backfillAuditChain, verifyAuditChain } from "../src/server/audit/verify";

async function main() {
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
  });

  try {
    const { updated } = await backfillAuditChain(prisma);
    const result = await verifyAuditChain(prisma);
    console.log(JSON.stringify({ updated, verify: result }, null, 2));
    if (!result.ok) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : "audit backfill failed");
  process.exitCode = 1;
});
