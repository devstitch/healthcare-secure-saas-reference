import "server-only";

import type { Role } from "@prisma/client";
import { prisma } from "@/server/db";
import { write, type AuditTx } from "@/server/audit/audit";

export type PhiActor = { id: string; role: Role };

export type PhiAuditOpts = {
  requestId: string;
  ip?: string | null;
  emergency?: boolean;
  resourceType?: string;
  resourceId?: string | null;
};

/**
 * Audit a single-record PHI read (PHI_VIEWED) before data is returned (R18).
 * Failures throw — caller must not return PHI.
 */
export async function auditRead(
  user: PhiActor,
  patientId: string,
  sections: string[],
  opts: PhiAuditOpts,
  tx?: AuditTx,
): Promise<void> {
  const run = async (t: AuditTx) => {
    await write(t, {
      actorId: user.id,
      actorRole: user.role,
      action: "PHI_VIEWED",
      resourceType: opts.resourceType ?? "patient",
      resourceId: opts.resourceId ?? patientId,
      patientId,
      outcome: "ALLOW",
      emergency: opts.emergency ?? false,
      sections,
      requestId: opts.requestId,
      ip: opts.ip ?? null,
    });
  };
  if (tx) {
    await run(tx);
    return;
  }
  await prisma.$transaction(async (t) => run(t));
}

/**
 * Audit list/search PHI exposure: one PHI_LISTED per patient, one transaction, chain preserved (R18).
 */
export async function auditList(
  user: PhiActor,
  patientIds: string[],
  sections: string[],
  opts: PhiAuditOpts,
  tx?: AuditTx,
): Promise<void> {
  const unique = [...new Set(patientIds.filter(Boolean))];
  if (unique.length === 0) return;

  const run = async (t: AuditTx) => {
    for (const patientId of unique) {
      await write(t, {
        actorId: user.id,
        actorRole: user.role,
        action: "PHI_LISTED",
        resourceType: opts.resourceType ?? "patient",
        resourceId: opts.resourceId ?? patientId,
        patientId,
        outcome: "ALLOW",
        emergency: opts.emergency ?? false,
        sections,
        requestId: opts.requestId,
        ip: opts.ip ?? null,
      });
    }
  };

  if (tx) {
    await run(tx);
    return;
  }
  await prisma.$transaction(async (t) => run(t));
}

/**
 * Fail-closed helper: audit first; only then load and return data.
 * If audit throws, `load` is never called.
 */
export async function withAuditedPhiRead<T>(
  audit: () => Promise<void>,
  load: () => Promise<T>,
): Promise<T> {
  await audit();
  return load();
}
