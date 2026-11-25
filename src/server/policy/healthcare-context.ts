import "server-only";

import { getEnv } from "@/server/config/env";
import { prisma } from "@/server/db/prisma";
import type { HealthCtx, HealthPolicyUser } from "./healthcare";

export type PatientAccess = HealthCtx & {
  patientId: string;
  patientUserId: string | null;
};

/** One query for relationship facts used by canHealth. */
export async function loadPatientAccess(
  user: HealthPolicyUser,
  patientId: string,
  now = new Date(),
): Promise<PatientAccess | null> {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: {
      id: true,
      userId: true,
      careTeam: {
        where: {
          staffUserId: user.id,
          active: true,
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
        },
        take: 1,
        select: { id: true },
      },
      emergencyGrants: {
        where: {
          userId: user.id,
          expiresAt: { gt: now },
        },
        take: 1,
        select: { id: true },
      },
    },
  });
  if (!patient) return null;

  const env = getEnv();
  return {
    patientId: patient.id,
    patientUserId: patient.userId,
    isSelf: patient.userId === user.id,
    careTeamActive: patient.careTeam.length > 0,
    emergencyActive: patient.emergencyGrants.length > 0,
    vendorAiAllowed: env.VENDOR_AI_ENABLED && Boolean(env.VENDOR_AI_BAA_REFERENCE),
  };
}
