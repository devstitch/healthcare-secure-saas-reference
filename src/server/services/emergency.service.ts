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
import { canHealth } from "@/server/policy/healthcare";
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

  // The pre-check above gives the friendly answer. Concurrent requests for the same clinician +
  // patient are then serialised by a transaction-level advisory lock and re-checked inside it:
  // two inserts racing on the exclusion constraint alone can deadlock in Postgres (40P01, which
  // does not name the constraint → 500, seen in CI). The constraint (FH-18) stays as the backstop.
  // Two-int4 key space, so it never collides with the audit-chain lock (single bigint).
  const grant = await prisma
    .$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${user.id}), hashtext(${patient.id}))`;
      const active = await tx.emergencyAccessGrant.findFirst({
        where: { userId: user.id, patientId: patient.id, expiresAt: { gt: new Date() } },
        select: { id: true },
      });
      if (active) throw new ConflictError("active_grant_exists");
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
        // D-11: the clinician's free-text reason can hold clinical detail, so it lives only on the
        // grant (reviewed by the privacy officer); the 6-year audit row never copies it (ADR-010).
        ip: opts.ip,
        requestId: opts.requestId,
      });
      return row;
    })
    .catch((error: unknown) => {
      if (
        error instanceof Error &&
        error.message.includes("EmergencyAccessGrant_one_active_per_user_patient")
      ) {
        throw new ConflictError("active_grant_exists");
      }
      throw error;
    });

  return {
    id: grant.id,
    patientId: patient.id,
    expiresAt: grant.expiresAt.toISOString(),
  };
}

export { endExpiredGrants } from "@/server/audit/emergency-end";
import { endExpiredGrants } from "@/server/audit/emergency-end";

/**
 * Privacy-officer review queue. It shows patient name + MRN, so it is a PHI list: one PHI_LISTED
 * per patient is written BEFORE the rows are returned, and a failed audit returns nothing
 * (docs/healthcare/06, FH-03).
 */
export async function listEmergencyQueue(
  user: SessionUser,
  opts: { requestId: string; ip?: string | null },
) {
  // Decided by the central policy (R3, FH-03); a refusal is audited by withApi.
  const noPatient = { careTeamActive: false, emergencyActive: false, isSelf: false, vendorAiAllowed: false };
  if (!canHealth(user, "emergency:review", {}, noPatient)) throw new ForbiddenError();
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
  if (
    !canHealth(user, "emergency:review", {}, {
      careTeamActive: false,
      emergencyActive: false,
      isSelf: false,
      vendorAiAllowed: false,
    })
  ) {
    throw new ForbiddenError();
  }
  const grant = await prisma.emergencyAccessGrant.findUnique({ where: { id } });
  if (!grant) throw new NotFoundError();
  if (body.outcome === "INAPPROPRIATE" && (!body.notes || body.notes.trim().length < 1)) {
    throw new ValidationFailedError([{ path: "notes", issue: "required" }]);
  }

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
