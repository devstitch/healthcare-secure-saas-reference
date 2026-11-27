import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { write } from "@/server/audit/audit";
import * as disclosures from "@/server/audit/disclosures";
import { getEnv } from "@/server/config/env";
import { decryptJson, encrypt } from "@/server/crypto";
import { prisma } from "@/server/db/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  VendorDisabledError,
} from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { loadAuthorizedPatient } from "@/server/policy/authorize-patient";
import { callAiSummary } from "@/server/vendors/gateway";
import { minimiseIntake } from "@/server/vendors/minimise";
import type { AiSummaryDecisionInput, ClinicalPayloadInput } from "@/shared/schemas";

export async function requestAiSummary(
  user: SessionUser,
  intakeId: string,
  opts: { requestId: string; ip?: string | null },
) {
  const intake = await prisma.intakeForm.findUnique({
    where: { id: intakeId },
    include: { patient: true },
  });
  if (!intake) throw new NotFoundError();
  if (intake.status !== "SUBMITTED" && intake.status !== "REVIEWED") {
    throw new ForbiddenError();
  }

  const { access } = await loadAuthorizedPatient(user, "ai:summarise", intake.patientId, opts);
  void access;

  const env = getEnv();
  // BAA gate FIRST (docs/healthcare/07, HC-17, FH-06): with the vendor disabled or no BAA on
  // record, nothing is decrypted, minimised or sent. The refusal is recorded as a BLOCKED
  // disclosure (VENDOR_DISCLOSURE_BLOCKED audit) and the client gets 503.
  if (!env.VENDOR_AI_ENABLED || !env.VENDOR_AI_BAA_REFERENCE) {
    await prisma.$transaction(async (tx) => {
      await disclosures.write(tx, {
        vendor: "ai-summary",
        purpose: "intake_summary",
        patientId: intake.patientId,
        intakeId: intake.id,
        fieldsSent: [],
        payloadHash: createHash("sha256").update("").digest("hex"),
        baaReference: env.VENDOR_AI_BAA_REFERENCE || "none",
        status: "BLOCKED",
        requestId: opts.requestId,
        actorId: user.id,
        actorRole: user.role,
        ip: opts.ip,
      });
    });
    throw new VendorDisabledError();
  }

  const clinical = decryptJson<ClinicalPayloadInput>(intake.clinicalEnc, intake.id);
  let emergencyName: string | undefined;
  if (intake.patient.emergencyContactEnc) {
    try {
      const raw = JSON.parse(
        (await import("@/server/crypto")).decrypt(
          intake.patient.emergencyContactEnc,
          intake.patient.id,
        ),
      ) as { name?: string };
      emergencyName = raw.name;
    } catch {
      emergencyName = undefined;
    }
  }

  const payload = minimiseIntake(clinical, {
    legalName: intake.patient.legalName,
    dateOfBirth: intake.patient.dateOfBirth,
    emergencyContactName: emergencyName,
  });
  const payloadHash = createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  const fieldsSent = Object.keys(payload).sort();


  const summaryId = randomUUID();
  let summaryText: string;
  try {
    summaryText = await callAiSummary(payload);
  } catch (err) {
    await prisma.$transaction(async (tx) => {
      await disclosures.write(tx, {
        vendor: "ai-summary",
        purpose: "intake_summary",
        patientId: intake.patientId,
        intakeId: intake.id,
        fieldsSent,
        payloadHash,
        baaReference: env.VENDOR_AI_BAA_REFERENCE,
        status: "BLOCKED",
        requestId: opts.requestId,
        actorId: user.id,
        actorRole: user.role,
        ip: opts.ip,
      });
    });
    throw err;
  }

  // Strip any residual MRN-like tokens from model output
  summaryText = summaryText.replace(/\bMRN[-_]?[A-Z0-9]+\b/gi, "[removed]").slice(0, 2000);

  const created = await prisma.$transaction(async (tx) => {
    await disclosures.write(tx, {
      vendor: "ai-summary",
      purpose: "intake_summary",
      patientId: intake.patientId,
      intakeId: intake.id,
      fieldsSent,
      payloadHash,
      baaReference: env.VENDOR_AI_BAA_REFERENCE,
      status: "RECORDED",
      requestId: opts.requestId,
      actorId: user.id,
      actorRole: user.role,
      ip: opts.ip,
    });
    return tx.aiSummary.create({
      data: {
        id: summaryId,
        intakeId: intake.id,
        patientId: intake.patientId,
        summaryEnc: encrypt(summaryText, summaryId),
        vendor: "ai-summary",
        status: "DRAFT",
        requestedById: user.id,
      },
    });
  });

  return { id: created.id, status: created.status, summary: summaryText };
}

export async function decideAiSummary(
  user: SessionUser,
  id: string,
  body: AiSummaryDecisionInput,
  opts: { requestId: string; ip?: string | null },
) {
  const row = await prisma.aiSummary.findUnique({ where: { id } });
  if (!row) throw new NotFoundError();
  if (row.status !== "DRAFT") throw new ConflictError("already_decided");
  await loadAuthorizedPatient(user, "ai:review", row.patientId, opts);

  const status = body.decision === "accept" ? "ACCEPTED" : "REJECTED";
  await prisma.$transaction(async (tx) => {
    const decided = await tx.aiSummary.updateMany({
      where: { id, status: "DRAFT" },
      data: { status, decidedById: user.id, decidedAt: new Date() },
    });
    if (decided.count !== 1) throw new ConflictError("already_decided");
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: body.decision === "accept" ? "AI_SUMMARY_ACCEPTED" : "AI_SUMMARY_REJECTED",
      resourceType: "ai_summary",
      resourceId: id,
      patientId: row.patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });

  return { id, status };
}
