import "server-only";

import { write } from "@/server/audit/audit";
import { prisma } from "@/server/db/prisma";
import { InvalidTransitionError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { endExpiredOnce } from "@/server/repos/break-glass.repo";
import type { BreakGlassInput } from "@/shared/schemas";

const GRANT_MS = 15 * 60 * 1000;

export async function startBreakGlass(
  user: SessionUser,
  body: BreakGlassInput,
  opts: { requestId: string; ip?: string | null },
) {
  const c = await prisma.case.findUnique({ where: { id: body.caseId } });
  if (!c) throw new NotFoundError();

  await endExpiredOnce(body.caseId, user.id, opts.requestId);

  const active = await prisma.breakGlassGrant.findFirst({
    where: { caseId: body.caseId, adminId: user.id, expiresAt: { gt: new Date() } },
  });
  if (active) throw new InvalidTransitionError("Break-glass already active");

  const expiresAt = new Date(Date.now() + GRANT_MS);
  const grant = await prisma.$transaction(async (tx) => {
    const row = await tx.breakGlassGrant.create({
      data: {
        caseId: body.caseId,
        adminId: user.id,
        reason: body.reason,
        expiresAt,
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: "ADMIN",
      action: "BREAK_GLASS_STARTED",
      resourceType: "break_glass",
      resourceId: row.id,
      outcome: "ALLOW",
      reason: body.reason,
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return row;
  });

  return { id: grant.id, expiresAt: grant.expiresAt.toISOString() };
}
