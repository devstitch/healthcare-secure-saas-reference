import "server-only";

import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { write } from "@/server/audit/audit";
import { auditRead, withAuditedPhiRead } from "@/server/audit/phi-read";
import { prisma } from "@/server/db/prisma";
import {
  toClinicianDocumentView,
  toFrontDeskDocumentView,
  toPatientDocumentView,
} from "@/server/dto/healthcare/document-views";
import { AppError, ForbiddenError, NotFoundError, UnsupportedMediaError } from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { documentsFor, loadAuthorizedPatient } from "@/server/policy/authorize-patient";
import type { DocumentCategory } from "@/server/policy/healthcare";
import {
  CLINICAL_MAX_BYTES,
  inspectFile,
  stripExif,
} from "@/server/storage/file-inspector";
import { putObject, getObjectBuffer, presignGetInline, presignGet } from "@/server/storage/s3";
import { scanner } from "@/server/storage/scanner";

function docDto(user: SessionUser, d: Parameters<typeof toFrontDeskDocumentView>[0]) {
  if (user.role === "FRONT_DESK") return toFrontDeskDocumentView(d);
  if (user.role === "PATIENT") return toPatientDocumentView(d);
  return toClinicianDocumentView(d);
}

export async function uploadClinicalDocument(
  user: SessionUser,
  patientId: string,
  category: DocumentCategory,
  file: { name: string; buffer: Buffer },
  opts: { requestId: string; ip?: string | null },
) {
  await loadAuthorizedPatient(user, "document:upload", patientId, opts, { category });

  let inspected;
  let buffer = file.buffer;
  try {
    inspected = inspectFile({ name: file.name, buffer }, { maxBytes: CLINICAL_MAX_BYTES });
    buffer = stripExif(buffer, inspected.mimeType);
    inspected = {
      ...inspected,
      sha256: createHash("sha256").update(buffer).digest("hex"),
    };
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
        resourceType: "patient",
        resourceId: patientId,
        patientId,
        outcome: "DENY",
        reason,
        ip: opts.ip,
        requestId: opts.requestId,
      });
    });
    throw error;
  }

  const scanStatus = await scanner.scan(buffer);
  const docId = randomUUID();
  const storageKey = `patients/${patientId}/${docId}`;
  await putObject(storageKey, buffer, inspected.mimeType);

  const doc = await prisma.$transaction(async (tx) => {
    const row = await tx.clinicalDocument.create({
      data: {
        id: docId,
        patientId,
        category,
        storageKey,
        mimeType: inspected.mimeType,
        sizeBytes: buffer.byteLength,
        sha256: inspected.sha256,
        originalNameSanitised: inspected.originalNameSanitised,
        scanStatus: scanStatus === "CLEAN" ? "CLEAN" : "PENDING",
        uploadedById: user.id,
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "DOCUMENT_UPLOADED",
      resourceType: "clinical_document",
      resourceId: row.id,
      patientId,
      outcome: "ALLOW",
      fieldNames: [category],
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return row;
  });

  return docDto(user, doc);
}

export async function listClinicalDocuments(
  user: SessionUser,
  patientId: string,
  opts: { requestId: string; ip?: string | null },
) {
  const { access } = await loadAuthorizedPatient(user, "document:list", patientId, opts);
  const where = documentsFor(user, patientId);
  const rows = await prisma.clinicalDocument.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });

  return withAuditedPhiRead(
    () =>
      auditRead(user, patientId, ["documents"], {
        requestId: opts.requestId,
        ip: opts.ip,
        emergency: access.emergencyActive,
      }),
    async () => rows.map((r) => docDto(user, r)),
  );
}

async function loadDocForAccess(
  user: SessionUser,
  docId: string,
  action: "document:view" | "document:download" | "document:share",
  opts: { requestId: string; ip?: string | null },
) {
  const doc = await prisma.clinicalDocument.findUnique({ where: { id: docId } });
  if (!doc) throw new NotFoundError();
  // A patient's view of their record holds only their own uploads and documents shared with them.
  // Anything else (e.g. after unshare) looks exactly like a missing document: 404, not 403 (J25-T5).
  // withApi still writes ACCESS_DENIED for it.
  if (user.role === "PATIENT" && doc.uploadedById !== user.id && !doc.sharedWithPatient) {
    throw new NotFoundError();
  }
  await loadAuthorizedPatient(user, action, doc.patientId, opts, {
    category: doc.category as DocumentCategory,
    uploadedBySelf: doc.uploadedById === user.id,
    sharedWithPatient: doc.sharedWithPatient,
  });
  return doc;
}

export async function issueViewUrl(
  user: SessionUser,
  docId: string,
  opts: { requestId: string; ip?: string | null },
) {
  const doc = await loadDocForAccess(user, docId, "document:view", opts);
  if (doc.scanStatus !== "CLEAN") throw new ForbiddenError();

  await prisma.$transaction(async (tx) => {
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "DOCUMENT_VIEWED",
      resourceType: "clinical_document",
      resourceId: docId,
      patientId: doc.patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });

  const url = await presignGetInline(doc.storageKey, 60, doc.mimeType);
  return { url, expiresInSeconds: 60 };
}

export async function findClinicalDocumentId(docId: string): Promise<string | null> {
  const doc = await prisma.clinicalDocument.findUnique({
    where: { id: docId },
    select: { id: true },
  });
  return doc?.id ?? null;
}

export async function issueDownloadUrl(
  user: SessionUser,
  docId: string,
  opts: { requestId: string; ip?: string | null },
) {
  const doc = await loadDocForAccess(user, docId, "document:download", opts);
  if (doc.scanStatus !== "CLEAN") throw new ForbiddenError();

  await prisma.$transaction(async (tx) => {
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "DOCUMENT_DOWNLOADED",
      resourceType: "clinical_document",
      resourceId: docId,
      patientId: doc.patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });

  const url = await presignGet(doc.storageKey, 60, doc.originalNameSanitised);
  return { url, expiresInSeconds: 60 };
}

export async function shareDocument(
  user: SessionUser,
  docId: string,
  share: boolean,
  opts: { requestId: string; ip?: string | null },
) {
  const doc = await loadDocForAccess(user, docId, "document:share", opts);
  await prisma.$transaction(async (tx) => {
    await tx.clinicalDocument.update({
      where: { id: docId },
      data: { sharedWithPatient: share },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: share ? "DOCUMENT_SHARED" : "DOCUMENT_UNSHARED",
      resourceType: "clinical_document",
      resourceId: docId,
      patientId: doc.patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });
  return { id: docId, sharedWithPatient: share };
}

/**
 * Nightly integrity job (docs/healthcare/05 §Integrity, HC-28, W2-10). Every stored object is
 * re-hashed and compared with its SHA-256. A mismatch OR an object that cannot be read is an
 * integrity failure: DOCUMENT_INTEGRITY_FAILED audit + DOCUMENT_INTEGRITY_FAILED alert, written in
 * one transaction. Audit/alert write errors are NOT swallowed — the job must fail loudly rather
 * than report a failure nobody recorded.
 */
export async function verifyDocumentIntegrity(): Promise<
  Array<{ id: string; ok: boolean; reason?: "hash_mismatch" | "object_unreadable" }>
> {
  const docs = await prisma.clinicalDocument.findMany();
  const results: Array<{ id: string; ok: boolean; reason?: "hash_mismatch" | "object_unreadable" }> = [];
  for (const doc of docs) {
    let reason: "hash_mismatch" | "object_unreadable" | undefined;
    try {
      const buf = await getObjectBuffer(doc.storageKey);
      const hash = Buffer.from(createHash("sha256").update(buf).digest("hex"), "utf8");
      const expected = Buffer.from(doc.sha256, "utf8");
      if (hash.length !== expected.length || !timingSafeEqual(hash, expected)) {
        reason = "hash_mismatch";
      }
    } catch {
      reason = "object_unreadable";
    }
    if (reason) {
      const why = reason;
      await prisma.$transaction(async (tx) => {
        await write(tx, {
          action: "DOCUMENT_INTEGRITY_FAILED",
          resourceType: "clinical_document",
          resourceId: doc.id,
          patientId: doc.patientId,
          outcome: "DENY",
          reason: why,
          requestId: `integrity-${doc.id}`,
        });
        await tx.alertEvent.create({
          data: { rule: "DOCUMENT_INTEGRITY_FAILED", detail: `document ${doc.id}: ${why}` },
        });
      });
    }
    results.push(reason ? { id: doc.id, ok: false, reason } : { id: doc.id, ok: true });
  }
  return results;
}
