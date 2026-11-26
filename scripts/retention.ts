/**
 * Retention job (Week 1 cases + J29 healthcare patients).
 *
 *   npm run job:retention
 *   npm run job:retention -- --execute --batch BATCH-1
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { DeleteObjectCommand, S3Client, type S3ClientConfig } from "@aws-sdk/client-s3";
import { write } from "../src/server/audit/audit";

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
    try {
      for (const d of c.documents) {
        await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: d.storageKey }));
      }
      await prisma.$transaction(async (tx) => {
        await tx.document.deleteMany({ where: caseId(c.id) });
        await tx.caseNote.deleteMany({ where: caseId(c.id) });
        await tx.statusChange.deleteMany({ where: caseId(c.id) });
        await tx.case.delete({ where: { id: c.id } });
      });
      deletedCases += 1;
    } catch {
      failedCaseIds.push(c.id);
      log(`retention: fail-closed case=${c.id}`);
    }
  }

  return {
    dryRun: false,
    expiredSessions: sessions.length,
    candidateCases: closed.length,
    deletedCases,
    failedCaseIds,
  };
}

function caseId(id: string) {
  return { caseId: id };
}

type Policy = {
  records: Record<string, { retainDays: number; basis: string; action: string }>;
};

function loadPolicy(): Policy {
  const p = process.env.RETENTION_POLICY_PATH
    ? path.resolve(process.env.RETENTION_POLICY_PATH)
    : path.join(process.cwd(), "config", "retention-policy.json");
  return JSON.parse(readFileSync(p, "utf8")) as Policy;
}

export async function runHealthcareRetention(opts: {
  prisma: PrismaClient;
  execute: boolean;
  batchId?: string;
  now?: Date;
  s3?: S3Client;
  bucket?: string;
  onlyPatientIds?: string[];
  log?: (msg: string) => void;
}) {
  const log = opts.log ?? console.log;
  const now = opts.now ?? new Date();
  const policy = loadPolicy();
  const retainDays = policy.records.patient?.retainDays ?? 2555;
  const cutoff = new Date(now.getTime() - retainDays * 24 * 60 * 60 * 1000);

  const patients = await opts.prisma.patient.findMany({
    where: opts.onlyPatientIds ? { id: { in: opts.onlyPatientIds } } : undefined,
    include: { appointments: { orderBy: { scheduledAt: "desc" }, take: 1 } },
  });

  const eligible: Array<{ patientId: string; reason: string }> = [];
  const skippedHold: string[] = [];

  for (const p of patients) {
    if (p.legalHold) {
      skippedHold.push(p.id);
      continue;
    }
    const lastVisit = p.appointments[0]?.scheduledAt ?? p.createdAt;
    if (lastVisit < cutoff) {
      eligible.push({ patientId: p.id, reason: "past_retainDays" });
    }
  }

  log(`retention: eligible=${eligible.length} skippedHold=${skippedHold.length}`);

  if (!opts.execute) {
    return { dryRun: true as const, eligible, skippedHold, deleted: [] as string[] };
  }
  if (!opts.batchId) {
    return {
      dryRun: false as const,
      eligible,
      skippedHold,
      deleted: [] as string[],
      refused: "approved_batch_id_required",
    };
  }

  const bucket = opts.bucket ?? process.env.S3_BUCKET!;
  const s3 =
    opts.s3 ??
    new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: "us-east-1",
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      },
    } satisfies S3ClientConfig);

  const deleted: string[] = [];
  for (const { patientId } of eligible) {
    const docs = await opts.prisma.clinicalDocument.findMany({ where: { patientId } });
    for (const d of docs) {
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: d.storageKey }));
    }

    const counts = {
      appointments: await opts.prisma.appointment.count({ where: { patientId } }),
      intakes: await opts.prisma.intakeForm.count({ where: { patientId } }),
      notes: await opts.prisma.clinicalNote.count({ where: { patientId } }),
      documents: docs.length,
    };

    await opts.prisma.$transaction(async (tx) => {
      await tx.clinicalDocument.deleteMany({ where: { patientId } });
      await tx.clinicalNote.deleteMany({ where: { patientId } });
      await tx.aiSummary.deleteMany({ where: { patientId } });
      await tx.intakeForm.deleteMany({ where: { patientId } });
      await tx.appointment.deleteMany({ where: { patientId } });
      await tx.careTeamMember.deleteMany({ where: { patientId } });
      await tx.emergencyAccessGrant.deleteMany({ where: { patientId } });
      await tx.patient.delete({ where: { id: patientId } });
      await tx.deletionRecord.create({
        data: {
          id: randomUUID(),
          batchId: opts.batchId!,
          patientId,
          counts,
        },
      });
      await write(tx, {
        action: "RECORD_RETENTION_DELETED",
        resourceType: "patient",
        resourceId: patientId,
        outcome: "ALLOW",
        requestId: `retention-${opts.batchId}`,
        reason: opts.batchId,
        fieldNames: Object.entries(counts).map(([k, v]) => `${k}:${v}`),
      });
    });
    deleted.push(patientId);
  }

  return { dryRun: false as const, eligible, skippedHold, deleted };
}

async function main() {
  const execute = process.argv.includes("--execute");
  const batchIdx = process.argv.indexOf("--batch");
  const batchId = batchIdx >= 0 ? process.argv[batchIdx + 1] : undefined;
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
  });

  try {
    const week1 = await runRetention({ prisma, execute });
    console.log(JSON.stringify({ week1 }, null, 2));
    const healthcare = await runHealthcareRetention({ prisma, execute, batchId });
    console.log(JSON.stringify({ healthcare }, null, 2));
    if (healthcare.refused) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : "retention failed");
  process.exitCode = 1;
});
