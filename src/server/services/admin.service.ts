import "server-only";

import { write } from "@/server/audit/audit";
import { invalidateAllSessions } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import {
  ForbiddenError,
  InvalidTransitionError,
  NotFoundError,
  ValidationFailedError,
} from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import type { UpdateUserInput } from "@/shared/schemas";
import type { Role } from "@prisma/client";

export async function assignCase(
  user: SessionUser,
  caseId: string,
  assigneeId: string,
  opts: { requestId: string; ip?: string | null },
) {
  const c = await prisma.case.findUnique({ where: { id: caseId } });
  if (!c) throw new NotFoundError();
  const assignee = await prisma.user.findUnique({ where: { id: assigneeId } });
  if (!assignee || assignee.role !== "TEAM" || !assignee.isActive) {
    throw new ValidationFailedError([{ path: "assigneeId", issue: "must_be_active_team" }]);
  }
  await prisma.$transaction(async (tx) => {
    await tx.case.update({ where: { id: caseId }, data: { assignedToId: assigneeId } });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "CASE_ASSIGNED",
      resourceType: "case",
      resourceId: caseId,
      outcome: "ALLOW",
      reason: assigneeId,
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });
  return { id: caseId, assignedToId: assigneeId };
}

export async function listUsers() {
  const users = await prisma.user.findMany({ orderBy: { createdAt: "desc" } });
  return users.map((u) => ({
    id: u.id,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    createdAt: u.createdAt.toISOString(),
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
  }));
}

export async function updateUser(
  actor: SessionUser,
  targetId: string,
  body: UpdateUserInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (actor.id === targetId) throw new ForbiddenError();
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw new NotFoundError();

  await prisma.$transaction(async (tx) => {
    const data: { role?: Role; isActive?: boolean } = {};
    if (body.role !== undefined) data.role = body.role;
    if (body.isActive !== undefined) data.isActive = body.isActive;
    await tx.user.update({ where: { id: targetId }, data });
    if (body.role !== undefined && body.role !== target.role) {
      await write(tx, {
        actorId: actor.id,
        actorRole: actor.role,
        action: "USER_ROLE_CHANGED",
        resourceType: "user",
        resourceId: targetId,
        outcome: "ALLOW",
        reason: `${target.role}->${body.role}`,
        ip: opts.ip,
        requestId: opts.requestId,
      });
    }
    if (body.isActive === false) {
      await write(tx, {
        actorId: actor.id,
        actorRole: actor.role,
        action: "USER_DEACTIVATED",
        resourceType: "user",
        resourceId: targetId,
        outcome: "ALLOW",
        ip: opts.ip,
        requestId: opts.requestId,
      });
    }
  });

  if (body.role !== undefined || body.isActive === false) {
    await invalidateAllSessions(targetId);
  }

  const updated = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
  return {
    id: updated.id,
    email: updated.email,
    role: updated.role,
    isActive: updated.isActive,
    createdAt: updated.createdAt.toISOString(),
    lastLoginAt: updated.lastLoginAt?.toISOString() ?? null,
  };
}

export async function listAudit(filters: {
  action?: string;
  actorId?: string;
  resourceId?: string;
  outcome?: string;
  from?: string;
  to?: string;
  page: number;
  size: number;
}) {
  const size = Math.min(filters.size, 50);
  const where: Record<string, unknown> = {};
  if (filters.action) where.action = filters.action;
  if (filters.actorId) where.actorId = filters.actorId;
  if (filters.resourceId) where.resourceId = filters.resourceId;
  if (filters.outcome) where.outcome = filters.outcome;
  if (filters.from || filters.to) {
    where.at = {
      ...(filters.from ? { gte: new Date(filters.from) } : {}),
      ...(filters.to ? { lte: new Date(filters.to) } : {}),
    };
  }
  const items = await prisma.auditEvent.findMany({
    where,
    orderBy: { at: "desc" },
    skip: (filters.page - 1) * size,
    take: size,
  });
  return {
    items: items.map((e) => ({
      id: e.id,
      at: e.at.toISOString(),
      actorId: e.actorId,
      actorRole: e.actorRole,
      action: e.action,
      resourceType: e.resourceType,
      resourceId: e.resourceId,
      outcome: e.outcome,
      reason: e.reason,
      requestId: e.requestId,
    })),
    page: filters.page,
    size,
  };
}

export async function addNote(
  user: SessionUser,
  caseId: string,
  body: string,
  opts: { requestId: string; ip?: string | null },
) {
  void opts;
  const c = await prisma.case.findUnique({ where: { id: caseId } });
  if (!c) throw new NotFoundError();
  const allowed =
    user.role === "ADMIN" || (user.role === "TEAM" && c.assignedToId === user.id);
  if (!allowed) {
    if (user.role === "TEAM") throw new NotFoundError();
    throw new ForbiddenError();
  }
  if (body.length < 1 || body.length > 2000) {
    throw new ValidationFailedError([{ path: "body", issue: "length" }]);
  }
  const note = await prisma.caseNote.create({
    data: { caseId, authorId: user.id, body },
  });
  return { id: note.id, body: note.body, createdAt: note.createdAt.toISOString() };
}
