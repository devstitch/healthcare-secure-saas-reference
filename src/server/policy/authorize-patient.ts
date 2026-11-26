import "server-only";

import { write } from "@/server/audit/audit";
import { endExpiredGrants } from "@/server/audit/emergency-end";
import { prisma } from "@/server/db/prisma";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { canHealth, type HealthAction, type HealthResource } from "./healthcare";
import { loadPatientAccess } from "./healthcare-context";

type Opts = { requestId: string; ip?: string | null };

/**
 * 404 if the user has no relationship that reveals the patient exists;
 * 403 if visible but the action is denied (ACCESS_DENIED audited).
 */
export async function loadAuthorizedPatient(
  user: SessionUser,
  action: HealthAction,
  patientId: string,
  opts: Opts,
  resource: HealthResource = {},
) {
  // FH-09: a clinician's expired emergency grant for this patient is closed (ENDED, once) before
  // the access decision, not only when a privacy officer happens to open the queue.
  if (user.role === "CLINICIAN") await endExpiredGrants(new Date(), { userId: user.id, patientId });
  const access = await loadPatientAccess(user, patientId);
  if (!access) throw new NotFoundError();

  const visible =
    access.isSelf ||
    access.careTeamActive ||
    access.emergencyActive ||
    user.role === "FRONT_DESK" ||
    user.role === "ADMIN" ||
    user.role === "PRIVACY_OFFICER";

  if (!visible) throw new NotFoundError();

  const allowed = canHealth(
    user,
    action,
    { ...resource, patientUserId: access.patientUserId },
    access,
  );
  if (!allowed) {
    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "ACCESS_DENIED",
        resourceType: "patient",
        resourceId: patientId,
        patientId,
        outcome: "DENY",
        reason: action,
        emergency: access.emergencyActive,
        ip: opts.ip,
        requestId: opts.requestId,
      });
    });
    throw new ForbiddenError();
  }

  return { access, patientId };
}

/** Clinician list scope: patients with an active care-team row. */
export function patientsForClinician(userId: string, now = new Date()) {
  return {
    careTeam: {
      some: {
        staffUserId: userId,
        active: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      },
    },
  };
}

export function appointmentsFor(
  user: SessionUser,
  now = new Date(),
): Record<string, unknown> {
  if (user.role === "FRONT_DESK") return {};
  if (user.role === "PATIENT") {
    return { patient: { userId: user.id } };
  }
  if (user.role === "CLINICIAN") {
    return {
      OR: [
        { clinicianId: user.id },
        { patient: patientsForClinician(user.id, now) },
      ],
    };
  }
  // Admin / privacy: no appointment list in Week 2
  return { id: "__none__" };
}

export function documentsFor(
  user: SessionUser,
  patientId: string,
  now = new Date(),
): Record<string, unknown> {
  const base = { patientId };
  if (user.role === "FRONT_DESK") {
    return { ...base, category: { in: ["ID_CARD", "INSURANCE_CARD"] } };
  }
  if (user.role === "PATIENT") {
    return {
      ...base,
      OR: [{ uploadedById: user.id }, { sharedWithPatient: true }],
    };
  }
  if (user.role === "CLINICIAN") {
    return {
      ...base,
      patient: patientsForClinician(user.id, now),
    };
  }
  return { ...base, id: "__none__" };
}
