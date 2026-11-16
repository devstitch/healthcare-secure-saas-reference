import "server-only";

import { randomUUID } from "node:crypto";
import { write } from "@/server/audit/audit";
import { prisma } from "@/server/db/prisma";
import {
  InvalidTransitionError,
  NotFoundError,
  UnsupportedMediaError,
} from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { denyAccess, loadAuthorizedCase } from "@/server/policy/authorize";
import { inspectFile } from "@/server/storage/file-inspector";
import { putObject, presignGet } from "@/server/storage/s3";
import { scanner } from "@/server/storage/scanner";
import { AppError } from "@/server/http/errors";

const MAX_DOCS = 5;

export async function uploadDocument(
  user: SessionUser,
  caseId: string,
  file: { name: string; buffer: Buffer },
  opts: { requestId: string; ip?: string | null },
) {
  const { case: c } = await loadAuthorizedCase(user, "document:upload", caseId, opts);
  const count = await prisma.document.count({ where: { caseId: c.id } });
  if (count >= MAX_DOCS) {
    throw new InvalidTransitionError("Document limit exceeded");
  }

  let inspected;
  try {
    inspected = inspectFile(file);
  } catch (error) {
    const reason =
      error instanceof UnsupportedMediaError
        ? "unsupported_media"
        : error instanceof AppError
          ? error.code
          : "rejected";
    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "DOCUMENT_UPLOAD_REJECTED",
        resourceType: "case",
        resourceId: c.id,
        outcome: "DENY",
        reason,
        ip: opts.ip,
        requestId: opts.requestId,
      });
    });
    throw error;
  }

  const scanStatus = await scanner.scan(file.buffer);
  const docId = randomUUID();
  const storageKey = `cases/${c.id}/${docId}`;
  await putObject(storageKey, file.buffer, inspected.mimeType);

  const doc = await prisma.$transaction(async (tx) => {
    const row = await tx.document.create({
      data: {
        id: docId,
        caseId: c.id,
        uploaderId: user.id,
        storageKey,
        mimeType: inspected.mimeType,
        sizeBytes: file.buffer.byteLength,
        sha256: inspected.sha256,
        originalNameSanitised: inspected.originalNameSanitised,
        scanStatus: scanStatus === "CLEAN" ? "CLEAN" : "PENDING",
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "DOCUMENT_UPLOADED",
      resourceType: "document",
      resourceId: row.id,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return row;
  });

  return {
    id: doc.id,
    name: doc.originalNameSanitised,
    sizeBytes: doc.sizeBytes,
    scanStatus: doc.scanStatus,
  };
}

export async function listDocuments(
  user: SessionUser,
  caseId: string,
  opts: { requestId: string; ip?: string | null },
) {
  const { case: c } = await loadAuthorizedCase(user, "case:read", caseId, opts);
  const docs = await prisma.document.findMany({ where: { caseId: c.id } });
  return docs.map((d) => ({
    id: d.id,
    name: d.originalNameSanitised,
    sizeBytes: d.sizeBytes,
    scanStatus: d.scanStatus,
  }));
}

export async function issueDownloadUrl(
  user: SessionUser,
  documentId: string,
  opts: { requestId: string; ip?: string | null },
) {
  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc) throw new NotFoundError();

  await loadAuthorizedCase(user, "document:download", doc.caseId, opts);
  if (doc.scanStatus !== "CLEAN") {
    // Fail closed on anything not scanned clean, and audit the refusal (docs/09 audit).
    await denyAccess(
      user,
      { resourceType: "document", resourceId: doc.id },
      `scan_status:${doc.scanStatus}`,
      opts,
    );
  }

  const url = await presignGet(doc.storageKey, 60, doc.originalNameSanitised);

  try {
    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "DOCUMENT_DOWNLOAD_URL_ISSUED",
        resourceType: "document",
        resourceId: doc.id,
        outcome: "ALLOW",
        ip: opts.ip,
        requestId: opts.requestId,
      });
    });
  } catch {
    // Fail closed — do not return URL if audit fails
    throw new Error("audit_failed");
  }

  return { url, expiresInSeconds: 60 };
}
