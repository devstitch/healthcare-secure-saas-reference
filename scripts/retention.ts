/**
 * Retention job (docs/01): dry-run by default.
 * npm run job:retention [-- --execute]
 *
 * Fail closed on S3 errors: never delete DB rows (incl. storageKey) if object delete failed.
 */
import { PrismaClient } from "@prisma/client";
import { DeleteObjectCommand, S3Client, type S3ClientConfig } from "@aws-sdk/client-s3";

const CLOSED_RETENTION_DAYS = 90;

export type RetentionDeps = {
  prisma: PrismaClient;
  s3?: S3Client;
  bucket?: string;
  now?: Date;
  execute?: boolean;
  log?: (msg: string) => void;
};

export type RetentionResult = {
  dryRun: boolean;
  expiredSessions: number;
  candidateCases: number;
  deletedCases: number;
  failedCaseIds: string[];
};

export async function runRetention(deps: RetentionDeps): Promise<RetentionResult> {
  const log = deps.log ?? console.log;
  const now = deps.now ?? new Date();
  const execute = deps.execute === true;
  const prisma = deps.prisma;
  const cutoff = new Date(now.getTime() - CLOSED_RETENTION_DAYS * 24 * 60 * 60 * 1000);

  const sessions = await prisma.session.findMany({
    where: { expiresAt: { lt: now } },
    select: { id: true },
  });
  log(`retention: expired sessions=${sessions.length}`);

  const closed = await prisma.case.findMany({
    where: { status: "CLOSED", updatedAt: { lt: cutoff } },
    include: { documents: true },
  });
  log(`retention: closed cases past retention=${closed.length}`);
  for (const c of closed) {
    log(`retention: case id=${c.id} docs=${c.documents.length}`);
  }

  if (!execute) {
    log("retention: dry-run (pass --execute to delete)");
    return {
      dryRun: true,
      expiredSessions: sessions.length,
      candidateCases: closed.length,
      deletedCases: 0,
      failedCaseIds: [],
    };
  }

  if (sessions.length) {
    await prisma.session.deleteMany({ where: { id: { in: sessions.map((s) => s.id) } } });
  }

  const bucket = deps.bucket ?? process.env.S3_BUCKET!;
  const s3 =
    deps.s3 ??
    new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: "us-east-1",
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      },
    } satisfies S3ClientConfig);

  const failedCaseIds: string[] = [];
  let deletedCases = 0;

  for (const c of closed) {
    let objectFailed = false;
    for (const d of c.documents) {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: d.storageKey }));
      } catch (err) {
        objectFailed = true;
        const code = err instanceof Error ? err.name : "S3Error";
        log(`retention: s3 delete failed caseId=${c.id} code=${code}`);
      }
    }
    if (objectFailed) {
      failedCaseIds.push(c.id);
      continue;
    }

    await prisma.$transaction(async (tx) => {
      await tx.document.deleteMany({ where: { caseId: c.id } });
      await tx.caseNote.deleteMany({ where: { caseId: c.id } });
      await tx.statusChange.deleteMany({ where: { caseId: c.id } });
      await tx.breakGlassGrant.deleteMany({ where: { caseId: c.id } });
      await tx.case.delete({ where: { id: c.id } });
    });
    deletedCases += 1;
    log(`retention: deleted case id=${c.id}`);
  }

  return {
    dryRun: false,
    expiredSessions: sessions.length,
    candidateCases: closed.length,
    deletedCases,
    failedCaseIds,
  };
}

async function main() {
  const prisma = new PrismaClient({
    datasources: {
      db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL },
    },
  });
  try {
    const result = await runRetention({
      prisma,
      execute: process.argv.includes("--execute"),
    });
    if (result.failedCaseIds.length > 0) {
      console.error(`retention: failed cases=${result.failedCaseIds.length}`);
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

const isMain =
  typeof process !== "undefined" &&
  process.argv[1] &&
  (process.argv[1].endsWith("retention.ts") || process.argv[1].endsWith("retention.js"));

if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
