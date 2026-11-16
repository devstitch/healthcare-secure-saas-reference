import "server-only";

import { write } from "@/server/audit/audit";
import { prisma } from "@/server/db/prisma";
import { InvalidTransitionError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { assertCan, loadAuthorizedCase } from "@/server/policy";
import { endExpiredOnce } from "@/server/repos/break-glass.repo";
import type { BreakGlassInput } from "@/shared/schemas";

const GRANT_MS = 15 * 60 * 1000;

/**
 * POST /api/admin/break-glass (docs/10 §2, DF-6, docs/09 §access).
 *  - can("breakglass:start") decides; a refusal is audited (ACCESS_DENIED) before the 403.
 *  - One active grant per case (any admin). The check and the insert run in one transaction
 *    that holds a row lock on the case, so two concurrent starts cannot both succeed.
 */
export async function startBreakGlass(
  user: SessionUser,
  body: BreakGlassInput,
  opts: { requestId: string; ip?: string | null },
) {
  await assertCan(user, "breakglass:start", { resourceType: "case", resourceId: body.caseId }, opts);
  // Unknown case → audited 404 (same path as every other case lookup).
  await loadAuthorizedCase(user, "case:read", body.caseId, opts);

  await endExpiredOnce(body.caseId, user.id, opts.requestId);

  const grant = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Case" WHERE id = ${body.caseId} FOR UPDATE`;
    if (locked.length === 0) throw new NotFoundError();

    const now = new Date();
    const active = await tx.breakGlassGrant.findFirst({
      where: { caseId: body.caseId, expiresAt: { gt: now } },
      select: { id: true },
    });
    if (active) throw new InvalidTransitionError("Break-glass already active for this case");

    const row = await tx.breakGlassGrant.create({
      data: {
        caseId: body.caseId,
        adminId: user.id,
        reason: body.reason,
        expiresAt: new Date(now.getTime() + GRANT_MS),
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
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
