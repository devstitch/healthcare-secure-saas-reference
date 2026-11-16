/**
 * Retention job (docs/01): dry-run by default.
 * npm run job:retention [-- --execute]
 */
import { PrismaClient } from "@prisma/client";
import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";

const CLOSED_RETENTION_DAYS = 90;
const execute = process.argv.includes("--execute");

async function main() {
  const prisma = new PrismaClient({
    datasources: {
      db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL },
    },
  });
  const cutoff = new Date(Date.now() - CLOSED_RETENTION_DAYS * 24 * 60 * 60 * 1000);

  // Expired sessions
  const sessions = await prisma.session.findMany({
    where: { expiresAt: { lt: new Date() } },
    select: { id: true },
  });
  console.log(`retention: expired sessions=${sessions.length}`);

  const closed = await prisma.case.findMany({
    where: { status: "CLOSED", updatedAt: { lt: cutoff } },
    include: { documents: true },
  });
  console.log(`retention: closed cases past retention=${closed.length}`);
  for (const c of closed) {
    console.log(`retention: case id=${c.id} docs=${c.documents.length}`);
  }

  if (!execute) {
    console.log("retention: dry-run (pass --execute to delete)");
    await prisma.$disconnect();
    return;
  }

  await prisma.session.deleteMany({ where: { id: { in: sessions.map((s) => s.id) } } });

  const s3 = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: "us-east-1",
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  });

  for (const c of closed) {
    for (const d of c.documents) {
      try {
        await s3.send(
          new DeleteObjectCommand({
            Bucket: process.env.S3_BUCKET!,
            Key: d.storageKey,
          }),
        );
      } catch {
        // continue
      }
    }
    await prisma.document.deleteMany({ where: { caseId: c.id } });
    await prisma.caseNote.deleteMany({ where: { caseId: c.id } });
    await prisma.statusChange.deleteMany({ where: { caseId: c.id } });
    await prisma.breakGlassGrant.deleteMany({ where: { caseId: c.id } });
    await prisma.case.delete({ where: { id: c.id } });
    console.log(`retention: deleted case id=${c.id}`);
  }

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
