import "server-only";

import { write } from "@/server/audit/audit";
import { decrypt, last4 } from "@/server/crypto";
import { prisma } from "@/server/db/prisma";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { loadAuthorizedCase } from "@/server/policy/authorize";
import { can } from "@/server/policy";
import type { RevealInput } from "@/shared/schemas";

export async function revealField(
  user: SessionUser,
  caseId: string,
  body: RevealInput,
  opts: { requestId: string; ip?: string | null },
) {
  const c = await prisma.case.findUnique({ where: { id: caseId } });
  if (!c) {
    await loadAuthorizedCase(user, "case:read", caseId, opts); // throws 404
    throw new NotFoundError();
  }

  // Customer owner: last-4 only (no case:reveal in can()); TEAM/ADMIN via policy.
  const isOwner = user.role === "CUSTOMER" && c.ownerId === user.id;
  if (isOwner) {
    if (body.field !== "nationalId") throw new ForbiddenError();
    try {
      await prisma.$transaction(async (tx) => {
        await write(tx, {
          actorId: user.id,
          actorRole: user.role,
          action: "FIELD_REVEALED",
          resourceType: "case",
          resourceId: caseId,
          outcome: "ALLOW",
          reason: `${body.field}:${body.reason}`,
          ip: opts.ip,
          requestId: opts.requestId,
        });
      });
    } catch {
      throw new Error("audit_failed");
    }
    return { field: body.field, value: c.nationalIdLast4 };
  }

  const { case: authorized, ctx } = await loadAuthorizedCase(user, "case:reveal", caseId, opts);
  if (!can(user, "case:reveal", authorized, ctx)) throw new ForbiddenError();

  let value: string;
  if (body.field === "nationalId") {
    value = decrypt(authorized.nationalIdEnc, authorized.id);
  } else if (body.field === "phone") {
    value = authorized.phone;
  } else {
    value = JSON.stringify(authorized.address);
  }

  try {
    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "FIELD_REVEALED",
        resourceType: "case",
        resourceId: caseId,
        outcome: "ALLOW",
        reason: `${body.field}:${body.reason}`,
        ip: opts.ip,
        requestId: opts.requestId,
      });
    });
  } catch {
    // Fail closed — never return the value if audit fails
    throw new Error("audit_failed");
  }

  return { field: body.field, value };
}
