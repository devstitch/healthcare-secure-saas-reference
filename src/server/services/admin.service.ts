import "server-only";

import { deny, write } from "@/server/audit/audit";
import { invalidateAllSessions } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import {
  ForbiddenError,
  NotFoundError,
  ValidationFailedError,
} from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { can } from "@/server/policy";
import { loadAuthorizedCase } from "@/server/policy/authorize";
import type { Action } from "@/server/policy/types";
import type { AuditQueryInput, NoteBodyInput, UpdateUserInput } from "@/shared/schemas";
import type { Role } from "@prisma/client";

async function requireAdminAction(
  user: SessionUser,
  action: Action,
  resourceType: string,
  resourceId: string | null,
  opts: { requestId: string; ip?: string | null },
): Promise<void> {
  if (can(user, action)) return;
  await prisma.$transaction(async (tx) => {
    await deny(tx, user, "ACCESS_DENIED", resourceType, resourceId, opts.requestId, opts.ip, action);
  });
  throw new ForbiddenError();
}

export async function assignCase(
  user: SessionUser,
  caseId: string,
  assigneeId: string,
  opts: { requestId: string; ip?: string | null },
) {
  await requireAdminAction(user, "case:assign", "case", caseId, opts);

  const c = await prisma.case.findUnique({ where: { id: caseId } });
  if (!c) throw new NotFoundError();
  const assignee = await prisma.user.findUnique({ where: { id: assigneeId } });
  if (!assignee || assignee.role !== "CLINICIAN" || !assignee.isActive) {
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

export async function listUsers(
  user: SessionUser,
  opts: { requestId: string; ip?: string | null },
) {
  await requireAdminAction(user, "user:manage", "user", null, opts);
  // FH-02: admins manage workforce accounts only (docs/healthcare/04). Patient accounts are
  // patient identifiers (email = PHI) and never appear in the admin list.
  const users = await prisma.user.findMany({
    where: { role: { not: "PATIENT" } },
    orderBy: { createdAt: "desc" },
  });
  return users.map((u) => ({
    id: u.id,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    createdAt: u.createdAt.toISOString(),
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    mfaEnabled: Boolean(u.mfaEnabledAt),
  }));
}

export async function updateUser(
  actor: SessionUser,
  targetId: string,
  body: UpdateUserInput,
  opts: { requestId: string; ip?: string | null },
) {
  await requireAdminAction(actor, "user:manage", "user", targetId, opts);

  if (actor.id === targetId) {
    await prisma.$transaction(async (tx) => {
      await deny(
        tx,
        actor,
        "ACCESS_DENIED",
        "user",
        targetId,
        opts.requestId,
        opts.ip,
        "user:manage:self",
      );
    });
    throw new ForbiddenError();
  }

  const target = await prisma.user.findUnique({ where: { id: targetId } });
  // Patient accounts are outside admin scope (FH-02): same 404 as a missing user (audited by withApi).
  if (!target || target.role === "PATIENT") throw new NotFoundError();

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
    mfaEnabled: Boolean(updated.mfaEnabledAt),
  };
}

export async function listAudit(
  user: SessionUser,
  filters: AuditQueryInput,
  opts: { requestId: string; ip?: string | null },
) {
  await requireAdminAction(user, "audit:read", "audit", null, opts);

  const size = Math.min(filters.size, 50);
  const where: {
    action?: AuditQueryInput["action"];
    actorId?: string;
    resourceId?: string;
    outcome?: AuditQueryInput["outcome"];
    at?: { gte?: Date; lte?: Date };
  } = {};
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
  const [total, items] = await Promise.all([
    prisma.auditEvent.count({ where }),
    prisma.auditEvent.findMany({
      where,
      orderBy: { at: "desc" },
      skip: (filters.page - 1) * size,
      take: size,
    }),
  ]);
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
    total,
  };
}

export async function addNote(
  user: SessionUser,
  caseId: string,
  body: NoteBodyInput["body"],
  opts: { requestId: string; ip?: string | null },
) {
  await loadAuthorizedCase(user, "case:note", caseId, opts);
  const note = await prisma.caseNote.create({
    data: { caseId, authorId: user.id, body },
  });
  return { id: note.id, body: note.body, createdAt: note.createdAt.toISOString() };
}
