import "server-only";

import { write } from "@/server/audit/audit";
import { auditList } from "@/server/audit/phi-read";
import { hashSearchTerm } from "@/server/audit/search-hmac";
import { prisma } from "@/server/db/prisma";
import { toAdminPatientRef } from "@/server/dto/healthcare/patient-views";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationFailedError,
} from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import type { AdminPatientLookupInput, AssignCareTeamInput } from "@/shared/schemas";

export async function assignCareTeam(
  user: SessionUser,
  body: AssignCareTeamInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "ADMIN") throw new ForbiddenError();

  const staff = await prisma.user.findUnique({ where: { id: body.staffUserId } });
  if (!staff || staff.role !== "CLINICIAN" || !staff.isActive) {
    throw new ValidationFailedError([{ path: "staffUserId", issue: "must_be_active_clinician" }]);
  }
  const patient = await prisma.patient.findUnique({ where: { id: body.patientId } });
  if (!patient) throw new NotFoundError();

  const endsAt = body.endsAt ? new Date(body.endsAt) : null;
  if (endsAt && endsAt.getTime() <= Date.now()) {
    // Allowed to create but grants no access (J22-T6) — still store the row.
  }

  const existing = await prisma.careTeamMember.findFirst({
    where: { patientId: body.patientId, staffUserId: body.staffUserId, active: true },
  });
  if (existing) throw new ConflictError("already_assigned");

  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.careTeamMember.create({
      data: {
        patientId: body.patientId,
        staffUserId: body.staffUserId,
        relation: body.relation,
        endsAt,
        assignedById: user.id,
        active: true,
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "CARE_TEAM_ASSIGNED",
      resourceType: "care_team",
      resourceId: created.id,
      patientId: body.patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return created;
  });

  return {
    id: row.id,
    patientId: row.patientId,
    staffUserId: row.staffUserId,
    relation: row.relation,
    endsAt: row.endsAt?.toISOString() ?? null,
    active: row.active,
  };
}

export async function removeCareTeam(
  user: SessionUser,
  assignmentId: string,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "ADMIN") throw new ForbiddenError();
  const row = await prisma.careTeamMember.findUnique({ where: { id: assignmentId } });
  if (!row || !row.active) throw new NotFoundError();

  await prisma.$transaction(async (tx) => {
    await tx.careTeamMember.update({
      where: { id: assignmentId },
      data: { active: false, endsAt: new Date() },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "CARE_TEAM_REMOVED",
      resourceType: "care_team",
      resourceId: assignmentId,
      patientId: row.patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });

  return { ok: true };
}

export async function listCareTeam(
  user: SessionUser,
  patientId: string,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "ADMIN") throw new ForbiddenError();
  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) throw new NotFoundError();

  const rows = await prisma.careTeamMember.findMany({
    where: { patientId },
    include: { staff: { select: { id: true, displayName: true, email: true, role: true } } },
    orderBy: { createdAt: "desc" },
  });

  await auditList(user, [patientId], ["care_team"], {
    requestId: opts.requestId,
    ip: opts.ip,
    resourceType: "care_team",
  });

  return {
    patient: toAdminPatientRef(patient),
    assignments: rows.map((r) => ({
      id: r.id,
      staffUserId: r.staffUserId,
      staffDisplayName: r.staff.displayName,
      relation: r.relation,
      active: r.active,
      startsAt: r.startsAt.toISOString(),
      endsAt: r.endsAt?.toISOString() ?? null,
    })),
  };
}

/**
 * Admin patient lookup for care-team assignment (ADR-011, HC-07). Exact MRN and exact legal
 * name (case-insensitive) must both match; anything else is 404 with no hint which part was
 * wrong. Returns the admin ref only (id, legal name, MRN, legal-hold flag) — never DOB,
 * contact or clinical data. The query is audited (PATIENT_SEARCHED with a keyed HMAC of the
 * term, never the term itself) and a hit is audited as PHI_LISTED before it is returned (R18).
 */
export async function lookupPatientForAdmin(
  user: SessionUser,
  body: AdminPatientLookupInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "ADMIN") throw new ForbiddenError();

  const row = await prisma.patient.findUnique({
    where: { mrn: body.mrn },
    select: { id: true, mrn: true, legalName: true, legalHold: true },
  });
  const match =
    row && row.legalName.trim().toLowerCase() === body.legalName.toLowerCase() ? row : null;

  await prisma.$transaction(async (tx) => {
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "PATIENT_SEARCHED",
      resourceType: "patient",
      outcome: "ALLOW",
      reason: hashSearchTerm(`admin|${body.mrn}|${body.legalName.toLowerCase()}`),
      fieldNames: [`resultCount:${match ? 1 : 0}`],
      ip: opts.ip,
      requestId: opts.requestId,
    });
    if (match) {
      await auditList(
        user,
        [match.id],
        ["admin_ref"],
        { requestId: opts.requestId, ip: opts.ip },
        tx,
      );
    }
  });

  if (!match) throw new NotFoundError();
  return toAdminPatientRef(match);
}
