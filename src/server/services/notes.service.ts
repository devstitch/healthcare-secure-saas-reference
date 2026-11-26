import "server-only";

import { randomUUID } from "node:crypto";
import { write } from "@/server/audit/audit";
import { encrypt } from "@/server/crypto";
import { prisma } from "@/server/db/prisma";
import { NotFoundError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { loadAuthorizedPatient } from "@/server/policy/authorize-patient";
import type { AmendNoteInput, CreateNoteInput } from "@/shared/schemas";

export async function createNote(
  user: SessionUser,
  patientId: string,
  body: CreateNoteInput,
  opts: { requestId: string; ip?: string | null },
) {
  await loadAuthorizedPatient(user, "note:create", patientId, opts);
  const id = randomUUID();
  const bodyEnc = encrypt(body.body, id);

  const row = await prisma.$transaction(async (tx) => {
    const note = await tx.clinicalNote.create({
      data: { id, patientId, authorId: user.id, bodyEnc },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "NOTE_CREATED",
      resourceType: "clinical_note",
      resourceId: id,
      patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return note;
  });

  return { id: row.id, createdAt: row.createdAt.toISOString() };
}

export async function amendNote(
  user: SessionUser,
  noteId: string,
  body: AmendNoteInput,
  opts: { requestId: string; ip?: string | null },
) {
  const original = await prisma.clinicalNote.findUnique({ where: { id: noteId } });
  if (!original) throw new NotFoundError();
  await loadAuthorizedPatient(user, "note:create", original.patientId, opts);

  const id = randomUUID();
  const bodyEnc = encrypt(body.body, id);

  const row = await prisma.$transaction(async (tx) => {
    const note = await tx.clinicalNote.create({
      data: {
        id,
        patientId: original.patientId,
        authorId: user.id,
        bodyEnc,
        amendsId: noteId,
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "NOTE_AMENDED",
      resourceType: "clinical_note",
      resourceId: id,
      patientId: original.patientId,
      outcome: "ALLOW",
      reason: body.reason,
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return note;
  });

  return { id: row.id, amendsId: noteId, createdAt: row.createdAt.toISOString() };
}
