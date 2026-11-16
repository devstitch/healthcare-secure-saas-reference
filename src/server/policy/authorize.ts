import "server-only";

import { deny } from "@/server/audit/audit";
import { prisma } from "@/server/db/prisma";
import { ForbiddenError, NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { activeFor } from "@/server/repos/break-glass.repo";
import * as casesRepo from "@/server/repos/cases.repo";
import { can } from "./can";
import type { Action, PolicyCtx } from "./types";

export async function loadAuthorizedCase(
  user: SessionUser,
  action: Action,
  caseId: string,
  opts?: { requestId?: string; ip?: string | null },
) {
  const c = await casesRepo.findById(caseId);
  const ctx: PolicyCtx = await activeFor(user, caseId);
  const requestId = opts?.requestId ?? "unknown";

  if (!c || !can(user, "case:read", c, ctx)) {
    await prisma.$transaction(async (tx) => {
      await deny(tx, user, "ACCESS_DENIED", "case", caseId, requestId, opts?.ip, action);
    });
    throw new NotFoundError();
  }
  if (action !== "case:read" && !can(user, action, c, ctx)) {
    await prisma.$transaction(async (tx) => {
      await deny(tx, user, "ACCESS_DENIED", "case", caseId, requestId, opts?.ip, action);
    });
    throw new ForbiddenError();
  }
  return { case: c, ctx };
}

export function listWhereFor(user: SessionUser): Record<string, string> | object {
  if (user.role === "CUSTOMER") return { ownerId: user.id };
  if (user.role === "TEAM") return { assignedToId: user.id };
  return {};
}
