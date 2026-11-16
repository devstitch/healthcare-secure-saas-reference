import "server-only";

import type { AuditAction, Outcome, Prisma, Role } from "@prisma/client";

export type AuditWriteInput = {
  actorId?: string | null;
  actorRole?: Role | null;
  action: AuditAction;
  resourceType: string;
  resourceId?: string | null;
  outcome: Outcome;
  reason?: string | null;
  ip?: string | null;
  requestId: string;
};

type Tx = {
  auditEvent: {
    create: (args: {
      data: Prisma.AuditEventUncheckedCreateInput;
    }) => Promise<unknown>;
  };
};

export async function write(tx: Tx, event: AuditWriteInput): Promise<void> {
  await tx.auditEvent.create({
    data: {
      actorId: event.actorId ?? null,
      actorRole: event.actorRole ?? null,
      action: event.action,
      resourceType: event.resourceType,
      resourceId: event.resourceId ?? null,
      outcome: event.outcome,
      reason: event.reason ?? null,
      ip: event.ip ?? null,
      requestId: event.requestId,
    },
  });
}

export async function deny(
  tx: Tx,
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
