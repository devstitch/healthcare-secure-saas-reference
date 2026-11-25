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

/**
 * Role-level actions with no case to load (case:create, breakglass:start, ...).
 * A denial is written as ACCESS_DENIED before the 403, so every refusal is audited.
 */
export async function assertCan(
  user: SessionUser,
  action: Action,
  target: { resourceType: string; resourceId?: string | null },
  opts?: { requestId?: string; ip?: string | null },
): Promise<void> {
  if (can(user, action)) return;
  await prisma.$transaction(async (tx) => {
    await deny(
      tx,
      user,
      "ACCESS_DENIED",
      target.resourceType,
      target.resourceId ?? null,
      opts?.requestId ?? "unknown",
      opts?.ip,
      action,
    );
  });
  throw new ForbiddenError();
}

/** Audited 403 for a denial decided after the case was loaded (e.g. document not CLEAN). */
export async function denyAccess(
  user: SessionUser,
  target: { resourceType: string; resourceId: string },
  reason: string,
  opts?: { requestId?: string; ip?: string | null },
): Promise<never> {
  await prisma.$transaction(async (tx) => {
    await deny(
      tx,
      user,
      "ACCESS_DENIED",
      target.resourceType,
      target.resourceId,
      opts?.requestId ?? "unknown",
      opts?.ip,
      reason,
    );
  });
  throw new ForbiddenError();
}

export function listWhereFor(user: SessionUser): Record<string, string> | object {
  if (user.role === "PATIENT") return { ownerId: user.id };
  if (user.role === "CLINICIAN") return { assignedToId: user.id };
  // FH-01: every other role sees no Week 1 cases (an empty scope, never "all").
  return { id: "__none__" };
}
