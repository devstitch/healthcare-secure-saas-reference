import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import type { AuditAction, Outcome, Prisma, Role } from "@prisma/client";
import {
  AUDIT_CHAIN_LOCK_KEY,
  AUDIT_GENESIS_HASH,
  computeAuditHash,
  type AuditCanonicalFields,
} from "@/server/audit/canonical";

export type AuditWriteInput = {
  actorId?: string | null;
  actorRole?: Role | null;
  action: AuditAction;
  resourceType: string;
  resourceId?: string | null;
  patientId?: string | null;
  outcome: Outcome;
  emergency?: boolean;
  reason?: string | null;
  sections?: string[];
  fieldNames?: string[];
  ip?: string | null;
  requestId: string;
};

export type AuditTx = {
  $executeRaw: Prisma.TransactionClient["$executeRaw"];
  auditEvent: {
    findFirst: Prisma.TransactionClient["auditEvent"]["findFirst"];
    create: Prisma.TransactionClient["auditEvent"]["create"];
  };
};

/**
 * Request-scoped record of whether this request already wrote an ACCESS_DENIED event.
 * withApi() runs every request inside a scope; if a request ends in 403/404 and no denial was
 * written, withApi writes one, so no refusal is ever silent (HC-01, R5, FE review FH-05).
 */
const denialScope = new AsyncLocalStorage<{ denialAudited: boolean }>();

export function runWithDenialScope<T>(fn: () => Promise<T>): Promise<T> {
  return denialScope.run({ denialAudited: false }, fn);
}

export function denialAuditedInScope(): boolean {
  return denialScope.getStore()?.denialAudited ?? false;
}

/**
 * Append one audit event under pg_advisory_xact_lock, maintaining the hash chain.
 * Call only inside a DB transaction. Never insert AuditEvent rows any other way (R19).
 */
export async function write(tx: AuditTx, event: AuditWriteInput): Promise<{ id: string; hash: string }> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AUDIT_CHAIN_LOCK_KEY})`;

  const last = await tx.auditEvent.findFirst({
    where: { hash: { not: null } },
    orderBy: [{ at: "desc" }, { id: "desc" }],
    select: { hash: true },
  });
  const prevHash = last?.hash ?? AUDIT_GENESIS_HASH;

  const id = randomUUID();
  const at = new Date();
  const fields: AuditCanonicalFields = {
    id,
    at: at.toISOString(),
    actorId: event.actorId ?? null,
    actorRole: event.actorRole ?? null,
    action: event.action,
    resourceType: event.resourceType,
    resourceId: event.resourceId ?? null,
    patientId: event.patientId ?? null,
    outcome: event.outcome,
    emergency: event.emergency ?? false,
    reason: event.reason ?? null,
    sections: event.sections ?? [],
    fieldNames: event.fieldNames ?? [],
    ip: event.ip ?? null,
    requestId: event.requestId,
    prevHash,
  };
  const hash = computeAuditHash(prevHash, fields);

  await tx.auditEvent.create({
    data: {
      id,
      at,
      actorId: fields.actorId,
      actorRole: fields.actorRole as Role | null,
      action: event.action,
      resourceType: fields.resourceType,
      resourceId: fields.resourceId,
      patientId: fields.patientId,
      outcome: event.outcome,
      emergency: fields.emergency,
      reason: fields.reason,
      sections: fields.sections,
      fieldNames: fields.fieldNames,
      ip: fields.ip,
      requestId: fields.requestId,
      prevHash,
      hash,
    },
  });

  if (event.action === "ACCESS_DENIED") {
    const scope = denialScope.getStore();
    if (scope) scope.denialAudited = true;
  }
  return { id, hash };
}

export async function deny(
  tx: AuditTx,
  user: { id: string; role: Role } | null,
  action: AuditAction,
  resourceType: string,
  resourceId: string | null,
  requestId: string,
  ip?: string | null,
  reason?: string | null,
): Promise<void> {
  await write(tx, {
    actorId: user?.id ?? null,
    actorRole: user?.role ?? null,
    action,
    resourceType,
    resourceId,
    outcome: "DENY",
    reason: reason ?? null,
    ip: ip ?? null,
    requestId,
  });
}
