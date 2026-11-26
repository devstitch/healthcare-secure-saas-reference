/**
 * Re-hash clinical document objects and flag mismatches (J25).
 *
 *   npm run job:document-integrity
 */
import { PrismaClient } from "@prisma/client";
import { verifyDocumentIntegrity } from "../src/server/services/clinical-documents.service";

async function main() {
  // Ensure env/prisma ready via service import side effects
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
  });
  try {
    const results = await verifyDocumentIntegrity();
    const failed = results.filter((r) => !r.ok);
    console.log(JSON.stringify({ scanned: results.length, failed: failed.length, failedIds: failed.map((f) => f.id) }, null, 2));
    if (failed.length) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : "integrity failed");
  process.exitCode = 1;
});
