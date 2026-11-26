import "server-only";

import type { PrismaClient } from "@prisma/client";
import {
  AUDIT_GENESIS_HASH,
  computeAuditHash,
  type AuditCanonicalFields,
} from "@/server/audit/canonical";

export type AuditVerifyResult = {
  ok: boolean;
  /** Last verified event id, or null if no hashed events. */
  verifiedUpTo: string | null;
  at: string | null;
  /** First broken event id when ok=false. */
  brokenId?: string;
  reason?: string;
};

type Row = {
  id: string;
  at: Date;
  actorId: string | null;
  actorRole: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  patientId: string | null;
  outcome: string;
  emergency: boolean;
  reason: string | null;
  sections: string[];
  fieldNames: string[];
  ip: string | null;
  requestId: string;
  prevHash: string | null;
  hash: string | null;
};

function toFields(row: Row, prevHash: string): AuditCanonicalFields {
  return {
    id: row.id,
    at: row.at.toISOString(),
    actorId: row.actorId,
    actorRole: row.actorRole,
    action: row.action,
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    patientId: row.patientId,
    outcome: row.outcome,
    emergency: row.emergency,
    reason: row.reason,
    sections: row.sections,
    fieldNames: row.fieldNames,
    ip: row.ip,
    requestId: row.requestId,
    prevHash,
  };
}

/**
 * Walk the hash chain. Legacy Week-1 rows with null hash are skipped as a prefix only;
 * any null after the first hashed event, or any hash mismatch, fails at that id.
 */
export async function verifyAuditChain(
  db: Pick<PrismaClient, "auditEvent">,
): Promise<AuditVerifyResult> {
  const events = (await db.auditEvent.findMany({
    orderBy: [{ at: "asc" }, { id: "asc" }],
  })) as Row[];

  const start = events.findIndex((e) => e.hash != null);
  if (start < 0) {
    return { ok: true, verifiedUpTo: null, at: null };
  }

  let prevHash = AUDIT_GENESIS_HASH;
  let lastId: string | null = null;
  let lastAt: string | null = null;

  for (let i = start; i < events.length; i++) {
    const row = events[i]!;
    if (row.hash == null || row.prevHash == null) {
      return {
        ok: false,
        verifiedUpTo: lastId,
        at: lastAt,
        brokenId: row.id,
        reason: "missing_hash",
      };
    }
    if (row.prevHash !== prevHash) {
      return {
        ok: false,
        verifiedUpTo: lastId,
        at: lastAt,
        brokenId: row.id,
        reason: "prev_hash_mismatch",
      };
    }
    const expected = computeAuditHash(prevHash, toFields(row, prevHash));
    if (expected !== row.hash) {
      return {
        ok: false,
        verifiedUpTo: lastId,
        at: lastAt,
        brokenId: row.id,
        reason: "hash_mismatch",
      };
    }
    prevHash = row.hash;
    lastId = row.id;
    lastAt = row.at.toISOString();
  }

  return { ok: true, verifiedUpTo: lastId, at: lastAt };
}

/**
 * Backfill prevHash/hash for legacy null rows (migrator / superuser only — sf_app cannot UPDATE).
 */
export async function backfillAuditChain(
  db: Pick<PrismaClient, "auditEvent">,
): Promise<{ updated: number }> {
  const events = (await db.auditEvent.findMany({
    orderBy: [{ at: "asc" }, { id: "asc" }],
  })) as Row[];

  let prevHash = AUDIT_GENESIS_HASH;
  let updated = 0;

  for (const row of events) {
    const fields = toFields(row, prevHash);
    const hash = computeAuditHash(prevHash, fields);
    if (row.hash !== hash || row.prevHash !== prevHash) {
      await db.auditEvent.update({
        where: { id: row.id },
        data: { prevHash, hash },
      });
      updated += 1;
    }
    prevHash = hash;
  }

  return { updated };
}
