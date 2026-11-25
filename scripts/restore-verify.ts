/**
 * Post-restore verification queries (J29).
 *
 *   npm run restore:verify
 */
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { verifyAuditChain } from "../src/server/audit/verify";
import { getObjectBuffer } from "../src/server/storage/s3";

async function main() {
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
  });

  try {
    const counts = {
      patients: await prisma.patient.count(),
      appointments: await prisma.appointment.count(),
      intakes: await prisma.intakeForm.count(),
      documents: await prisma.clinicalDocument.count(),
      notes: await prisma.clinicalNote.count(),
      auditEvents: await prisma.auditEvent.count(),
    };

    let hashSampleOk = true;
    const sample = await prisma.clinicalDocument.findFirst();
    if (sample) {
      try {
        const buf = await getObjectBuffer(sample.storageKey);
        const hash = createHash("sha256").update(buf).digest("hex");
        hashSampleOk = hash === sample.sha256;
      } catch {
        hashSampleOk = false;
      }
    }

    const chain = await verifyAuditChain(prisma);
    const ok = chain.ok && hashSampleOk;
    console.log(JSON.stringify({ ok, counts, hashSampleOk, chain }, null, 2));
    if (!ok) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : "restore-verify failed");
  process.exitCode = 1;
});
