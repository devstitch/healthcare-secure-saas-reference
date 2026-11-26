import "server-only";

import { write } from "@/server/audit/audit";
import { prisma } from "@/server/db/prisma";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import type { PrivacyAuditQueryInput } from "@/shared/schemas";

/** Patient-facing labels (H20 / HF-6) — no internal action codes in the UI. */
const FRIENDLY: Record<string, string> = {
  PHI_VIEWED: "Viewed your chart",
  PHI_LISTED: "Saw you on a list",
  INSURANCE_REVEALED: "Revealed insurance details",
  DOCUMENT_VIEWED: "Viewed a document",
  DOCUMENT_DOWNLOADED: "Downloaded a document",
  DOCUMENT_UPLOADED: "Uploaded a document",
  DOCUMENT_SHARED: "Shared a document with you",
  EMERGENCY_ACCESS_STARTED: "Started emergency access",
  INTAKE_SUBMITTED: "Submitted intake (you)",
  ACCESS_REPORT_VIEWED: "Opened this access report",
};

export async function listPrivacyAudit(
  user: SessionUser,
  query: PrivacyAuditQueryInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "PRIVACY_OFFICER") throw new ForbiddenError();

  const where: Record<string, unknown> = {};
  if (query.patientId) where.patientId = query.patientId;
  if (query.actorId) where.actorId = query.actorId;
  if (query.action) where.action = query.action;
  if (query.emergency !== undefined) where.emergency = query.emergency;
  if (query.outcome) where.outcome = query.outcome;
  if (query.from || query.to) {
    where.at = {
      ...(query.from ? { gte: new Date(query.from) } : {}),
      ...(query.to ? { lte: new Date(query.to) } : {}),
    };
  }

  const take = Math.min(query.size, 100);
  const skip = (query.page - 1) * take;
  const [items, total] = await Promise.all([
    prisma.auditEvent.findMany({
      where,
      skip,
      take,
      orderBy: { at: "desc" },
      select: {
        id: true,
        at: true,
        actorId: true,
        actorRole: true,
        action: true,
        resourceType: true,
        resourceId: true,
        patientId: true,
        outcome: true,
        emergency: true,
        sections: true,
        fieldNames: true,
        reason: true,
      },
    }),
    prisma.auditEvent.count({ where }),
  ]);

  if (query.patientId) {
    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "ACCESS_REPORT_VIEWED",
        resourceType: "patient",
        resourceId: query.patientId!,
        patientId: query.patientId!,
        outcome: "ALLOW",
        ip: opts.ip,
        requestId: opts.requestId,
      });
    });
  }

  return { items, page: query.page, size: take, total };
}

export async function patientAccessReport(
  user: SessionUser,
  patientId: string,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "PRIVACY_OFFICER") throw new ForbiddenError();
  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) throw new NotFoundError();

  const rows = await prisma.auditEvent.findMany({
    where: { patientId },
    orderBy: { at: "desc" },
    take: 200,
    include: { actor: { select: { displayName: true, role: true } } },
  });

  await prisma.$transaction(async (tx) => {
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "ACCESS_REPORT_VIEWED",
      resourceType: "patient",
      resourceId: patientId,
      patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });

  return rows.map((r) => ({
    actorRole: r.actorRole,
    actorDisplayName: r.actor?.displayName ?? "system",
    action: r.action,
    at: r.at.toISOString(),
    emergency: r.emergency,
    outcome: r.outcome,
  }));
}

export async function myAccessReport(
  user: SessionUser,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "PATIENT") throw new ForbiddenError();
  const patient = await prisma.patient.findFirst({ where: { userId: user.id } });
  if (!patient) throw new NotFoundError();

  const rows = await prisma.auditEvent.findMany({
    where: { patientId: patient.id },
    orderBy: { at: "desc" },
    take: 100,
    include: { actor: { select: { displayName: true, role: true } } },
  });

  await prisma.$transaction(async (tx) => {
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "ACCESS_REPORT_VIEWED",
      resourceType: "patient",
      resourceId: patient.id,
      patientId: patient.id,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });

  return rows.map((r) => ({
    actorRole: r.actorRole,
    actorDisplayName: r.actor?.displayName ?? "system",
    action: FRIENDLY[r.action] ?? r.action,
    at: r.at.toISOString(),
  }));
}
