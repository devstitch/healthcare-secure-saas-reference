import "server-only";

import { write } from "@/server/audit/audit";
import { prisma } from "@/server/db/prisma";
import {
  ForbiddenError,
  InvalidTransitionError,
  ValidationFailedError,
} from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { canTransition } from "@/server/policy";
import { loadAuthorizedCase } from "@/server/policy/authorize";
import type { TransitionInput } from "@/shared/schemas";
import type { Status } from "@prisma/client";

export async function transitionCase(
  user: SessionUser,
  caseId: string,
  body: TransitionInput,
  opts: { requestId: string; ip?: string | null },
) {
  const { case: c } = await loadAuthorizedCase(user, "case:read", caseId, opts);
  const decision = canTransition(user, c, body.to);
  if (decision === "ROLE_FORBIDDEN") {
    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "ACCESS_DENIED",
        resourceType: "case",
        resourceId: caseId,
        outcome: "DENY",
        reason: `transition:${body.to}`,
        ip: opts.ip,
        requestId: opts.requestId,
      });
    });
    throw new ForbiddenError();
  }
  if (decision === "INVALID_STATE") throw new InvalidTransitionError();

  if (
    (body.to === "INFO_REQUESTED" ||
      body.to === "APPROVED" ||
      body.to === "REJECTED" ||
      (c.status === "CLOSED" && body.to === "IN_REVIEW")) &&
    !body.reason
  ) {
    throw new ValidationFailedError([{ path: "reason", issue: "required" }]);
  }

  // docs/10 §4: INFO_REQUESTED → IN_REVIEW requires response or new document
  if (c.status === "INFO_REQUESTED" && body.to === "IN_REVIEW") {
    const lastInfo = await prisma.statusChange.findFirst({
      where: { caseId: c.id, to: "INFO_REQUESTED" },
      orderBy: { createdAt: "desc" },
    });
    const since = lastInfo?.createdAt ?? c.updatedAt;
    const newDocs = await prisma.document.count({
      where: { caseId: c.id, createdAt: { gt: since } },
    });
    if (!body.reason && newDocs < 1) {
      throw new ValidationFailedError([
        { path: "reason", issue: "response_or_new_document_required" },
      ]);
    }
  }

  if (c.status === "DRAFT" && body.to === "SUBMITTED") {
    const docs = await prisma.document.count({ where: { caseId: c.id } });
    if (docs < 1) throw new InvalidTransitionError("At least one document required");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.case.updateMany({
      where: { id: c.id, status: c.status },
      data: { status: body.to as Status },
    });
    if (result.count === 0) {
      throw new InvalidTransitionError("Concurrent status change");
    }
    const row = await tx.case.findUniqueOrThrow({ where: { id: c.id } });
    await tx.statusChange.create({
      data: {
        caseId: c.id,
        from: c.status,
        to: body.to as Status,
        actorId: user.id,
        reason: body.reason ?? null,
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "CASE_STATUS_CHANGED",
      resourceType: "case",
      resourceId: c.id,
      outcome: "ALLOW",
      reason: `${c.status}->${body.to}`,
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return row;
  });

  return { id: updated.id, status: updated.status };
}
