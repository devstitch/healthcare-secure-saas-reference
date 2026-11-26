import "server-only";

import type { SessionUser } from "@/server/http/with-api";
import { assertCan } from "@/server/policy";
import type { BreakGlassInput } from "@/shared/schemas";

/**
 * Week 1 admin break-glass is retired (ADR-007, docs/10 §2).
 * The endpoint remains only so callers get an audited 403 via can("breakglass:start").
 */
export async function startBreakGlass(
  user: SessionUser,
  body: BreakGlassInput,
  opts: { requestId: string; ip?: string | null },
): Promise<never> {
  await assertCan(user, "breakglass:start", { resourceType: "case", resourceId: body.caseId }, opts);
  // assertCan always denies breakglass:start; this line is unreachable.
  throw new Error("unreachable: admin break-glass is retired");
}
