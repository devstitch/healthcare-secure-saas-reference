import "server-only";

import { write } from "@/server/audit/audit";
import { prisma } from "@/server/db/prisma";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import type { LegalHoldBodyInput } from "@/shared/schemas";

export async function setLegalHold(
  user: SessionUser,
  patientId: string,
  body: LegalHoldBodyInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "ADMIN" && user.role !== "PRIVACY_OFFICER") throw new ForbiddenError();
  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) throw new NotFoundError();

  await prisma.$transaction(async (tx) => {
    await tx.patient.update({
      where: { id: patientId },
      data: {
        legalHold: body.hold,
        legalHoldReason: body.hold ? body.reason : null,
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: body.hold ? "LEGAL_HOLD_SET" : "LEGAL_HOLD_RELEASED",
      resourceType: "patient",
      resourceId: patientId,
      patientId,
      outcome: "ALLOW",
      reason: body.reason,
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });

  return { id: patientId, legalHold: body.hold };
}
