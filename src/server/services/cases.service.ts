import "server-only";

import { write } from "@/server/audit/audit";
import { encrypt, last4 } from "@/server/crypto";
import { prisma } from "@/server/db/prisma";
import { toCaseViewFor } from "@/server/dto/case-views";
import { NotFoundError, ValidationFailedError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { assertCan, listWhereFor, loadAuthorizedCase } from "@/server/policy/authorize";
import * as casesRepo from "@/server/repos/cases.repo";
import type { CreateCaseInput, PaginationInput, UpdateCaseInput } from "@/shared/schemas";
import { randomUUID } from "node:crypto";

export async function listCases(
  user: SessionUser,
  page: PaginationInput,
  requestId: string,
) {
  void requestId;
  const where = listWhereFor(user);
  const take = Math.min(page.size, 50);
  const skip = (page.page - 1) * take;
  const { items, total } = await casesRepo.listScoped({ where, skip, take });
  return {
    items: items.map((c) => toCaseViewFor(user, c)),
    page: page.page,
    size: take,
    total,
  };
}

export async function getCase(
  user: SessionUser,
  caseId: string,
  opts: { requestId: string; ip?: string | null },
) {
  const { case: base, ctx } = await loadAuthorizedCase(user, "case:read", caseId, opts);
  const full = await casesRepo.findByIdWithDocs(base.id);
  if (!full) throw new NotFoundError();
  return toCaseViewFor(user, full, ctx);
}

export async function createCase(
  user: SessionUser,
  body: CreateCaseInput,
  opts: { requestId: string; ip?: string | null },
) {
  await assertCan(user, "case:create", { resourceType: "case" }, opts);
  const caseId = randomUUID();
  const nationalIdEnc = encrypt(body.nationalId, caseId);
  const nationalIdLast4 = last4(body.nationalId);

  const created = await prisma.$transaction(async (tx) => {
    const c = await casesRepo.create(tx, {
      id: caseId,
      ownerId: user.id,
      fullName: body.fullName,
      dateOfBirth: new Date(body.dateOfBirth + "T00:00:00.000Z"),
      phone: body.phone,
      address: body.address,
      nationalIdEnc,
      nationalIdLast4,
      reason: body.reason,
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "CASE_CREATED",
      resourceType: "case",
      resourceId: c.id,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return c;
  });

  return toCaseViewFor(user, { ...created, documents: [] });
}

export async function updateCase(
  user: SessionUser,
  caseId: string,
  body: UpdateCaseInput,
  opts: { requestId: string; ip?: string | null },
) {
  // Reject mass-assignment keys if somehow present
  for (const banned of ["status", "ownerId", "assignedToId", "role"] as const) {
    if (Object.prototype.hasOwnProperty.call(body, banned)) {
      throw new ValidationFailedError([{ path: banned, issue: "forbidden_field" }]);
    }
  }

  const { case: c } = await loadAuthorizedCase(user, "case:update", caseId, opts);
  const changed: string[] = [];
  const data: Record<string, unknown> = {};
  if (body.fullName !== undefined) {
    data.fullName = body.fullName;
    changed.push("fullName");
  }
  if (body.dateOfBirth !== undefined) {
    data.dateOfBirth = new Date(body.dateOfBirth + "T00:00:00.000Z");
    changed.push("dateOfBirth");
  }
  if (body.phone !== undefined) {
    data.phone = body.phone;
    changed.push("phone");
  }
  if (body.address !== undefined) {
    data.address = body.address;
    changed.push("address");
  }
  if (body.reason !== undefined) {
    data.reason = body.reason;
    changed.push("reason");
  }
  if (body.nationalId !== undefined) {
    data.nationalIdEnc = encrypt(body.nationalId, c.id);
    data.nationalIdLast4 = last4(body.nationalId);
    changed.push("nationalId");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await casesRepo.updateFields(tx, c.id, data);
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "CASE_UPDATED",
      resourceType: "case",
      resourceId: c.id,
      outcome: "ALLOW",
      reason: changed.join(","),
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return row;
  });

  const full = await casesRepo.findByIdWithDocs(updated.id);
  return toCaseViewFor(user, full!);
}
