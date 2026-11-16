import "server-only";

import { write } from "@/server/audit/audit";
import { decrypt } from "@/server/crypto";
import { prisma } from "@/server/db/prisma";
import type { SessionUser } from "@/server/http/with-api";
import { denyAccess, loadAuthorizedCase, revealModeFor } from "@/server/policy";
import type { RevealInput } from "@/shared/schemas";

/**
 * POST /api/cases/:id/reveal (docs/10 §2, docs/06 §5).
 * Not visible → 404 (audited by loadAuthorizedCase). Visible but not allowed → audited 403.
 * The value is returned only after FIELD_REVEALED is committed (fail closed).
 */
export async function revealField(
  user: SessionUser,
  caseId: string,
  body: RevealInput,
  opts: { requestId: string; ip?: string | null },
) {
  const { case: c, ctx } = await loadAuthorizedCase(user, "case:read", caseId, opts);
  const mode = revealModeFor(user, c, body.field, ctx);
  if (mode === "DENY") {
    await denyAccess(user, { resourceType: "case", resourceId: c.id }, `case:reveal:${body.field}`, opts);
  }

  let value: string;
  if (mode === "LAST4") {
    value = c.nationalIdLast4;
  } else if (body.field === "nationalId") {
    value = decrypt(c.nationalIdEnc, c.id);
  } else if (body.field === "phone") {
    value = c.phone;
  } else {
    value = JSON.stringify(c.address);
  }

  try {
    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "FIELD_REVEALED",
        resourceType: "case",
        resourceId: c.id,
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
