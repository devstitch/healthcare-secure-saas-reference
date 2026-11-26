/**
 * Walk the audit hash chain and print the first broken event id (J20 / HC-13).
 *
 *   npm run audit:verify
 */
import { PrismaClient } from "@prisma/client";
import { verifyAuditChain } from "../src/server/audit/verify";

async function main() {
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
  });

  try {
    const result = await verifyAuditChain(prisma);
    if (result.ok) {
      console.log(
        JSON.stringify(
          {
            ok: true,
            verifiedUpTo: result.verifiedUpTo,
            at: result.at,
          },
          null,
          2,
        ),
      );
      return;
    }
    console.error(
      JSON.stringify(
        {
          ok: false,
          brokenId: result.brokenId,
          reason: result.reason,
          verifiedUpTo: result.verifiedUpTo,
          at: result.at,
        },
        null,
        2,
      ),
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : "audit verify failed");
  process.exitCode = 1;
});
