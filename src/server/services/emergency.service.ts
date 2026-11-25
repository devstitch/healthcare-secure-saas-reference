import "server-only";

import { write } from "@/server/audit/audit";
import { auditList, withAuditedPhiRead } from "@/server/audit/phi-read";
import { prisma } from "@/server/db/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationFailedError,
} from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { loadPatientAccess } from "@/server/policy/healthcare-context";
import type { EmergencyAccessRequestInput, EmergencyReviewInput } from "@/shared/schemas";

const GRANT_MS = 30 * 60 * 1000;

export async function requestEmergencyAccess(
  user: SessionUser,
  body: EmergencyAccessRequestInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "CLINICIAN") throw new ForbiddenError();
  if (!body.reason || body.reason.length < 20) {
    throw new ValidationFailedError([{ path: "reason", issue: "min_length" }]);
  }

  const patient = await prisma.patient.findUnique({ where: { mrn: body.mrn } });
  if (!patient) throw new NotFoundError();

  const access = await loadPatientAccess(user, patient.id);
  if (access?.careTeamActive) throw new ConflictError("already_on_team");

  const existing = await prisma.emergencyAccessGrant.findFirst({
    where: {
      userId: user.id,
      patientId: patient.id,
      expiresAt: { gt: new Date() },
    },
  });
  if (existing) throw new ConflictError("active_grant_exists");

  const grant = await prisma.$transaction(async (tx) => {
    const row = await tx.emergencyAccessGrant.create({
      data: {
        userId: user.id,
        patientId: patient.id,
        reason: body.reason,
        expiresAt: new Date(Date.now() + GRANT_MS),
        reviewStatus: "PENDING",
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "EMERGENCY_ACCESS_STARTED",
      resourceType: "emergency_access",
      resourceId: row.id,
      patientId: patient.id,
      outcome: "ALLOW",
      emergency: true,
      reason: body.reason,
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return row;
  });

  return {
    id: grant.id,
    patientId: patient.id,
    expiresAt: grant.expiresAt.toISOString(),
  };
}

/** Lazy end expired grants exactly once. */
export async function endExpiredGrants(now = new Date()): Promise<number> {
  const expired = await prisma.emergencyAccessGrant.findMany({
    where: {
      expiresAt: { lte: now },
      reviewStatus: "PENDING",
      // use reason marker? Spec: EMERGENCY_ACCESS_ENDED once — track via audit uniqueness
    },
  });
  let ended = 0;
  for (const g of expired) {
    const already = await prisma.auditEvent.findFirst({
      where: {
        action: "EMERGENCY_ACCESS_ENDED",
        resourceId: g.id,
      },
    });
    if (already) continue;
    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: g.userId,
        actorRole: "CLINICIAN",
        action: "EMERGENCY_ACCESS_ENDED",
        resourceType: "emergency_access",
        resourceId: g.id,
        patientId: g.patientId,
        outcome: "ALLOW",
        emergency: true,
        requestId: `expire-${g.id}`,
      });
    });
    ended += 1;
  }
  return ended;
}

/**
 * Privacy-officer review queue. It shows patient name + MRN, so it is a PHI list: one PHI_LISTED
 * per patient is written BEFORE the rows are returned, and a failed audit returns nothing
 * (docs/healthcare/06, FH-03).
 */
export async function listEmergencyQueue(
  user: SessionUser,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "PRIVACY_OFFICER") throw new ForbiddenError();
  await endExpiredGrants();
  const rows = await prisma.emergencyAccessGrant.findMany({
    where: { reviewStatus: "PENDING" },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, displayName: true, role: true } },
      patient: { select: { id: true, mrn: true, legalName: true } },
    },
  });
  return withAuditedPhiRead(
    () =>
      auditList(
        user,
        rows.map((r) => r.patient.id),
        ["demographics"],
        {
          requestId: opts.requestId,
          ip: opts.ip,
          resourceType: "emergency_access",
        },
      ),
    async () =>
      rows.map((r) => ({
        id: r.id,
        actorDisplayName: r.user.displayName,
        actorRole: r.user.role,
        patient: { id: r.patient.id, mrn: r.patient.mrn, legalName: r.patient.legalName },
        reason: r.reason,
        expiresAt: r.expiresAt.toISOString(),
        createdAt: r.createdAt.toISOString(),
        reviewStatus: r.reviewStatus,
      })),
  );
}

export async function reviewEmergency(
  user: SessionUser,
  id: string,
  body: EmergencyReviewInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "PRIVACY_OFFICER") throw new ForbiddenError();
  const grant = await prisma.emergencyAccessGrant.findUnique({ where: { id } });
  if (!grant) throw new NotFoundError();

  await prisma.$transaction(async (tx) => {
    await tx.emergencyAccessGrant.update({
      where: { id },
      data: {
        reviewStatus: body.outcome,
        reviewedById: user.id,
        reviewNotes: body.notes ?? null,
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "EMERGENCY_ACCESS_REVIEWED",
      resourceType: "emergency_access",
      resourceId: id,
      patientId: grant.patientId,
      outcome: "ALLOW",
      reason: body.outcome,
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });

  return { id, reviewStatus: body.outcome };
}
