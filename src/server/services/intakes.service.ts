import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { write } from "@/server/audit/audit";
import { auditRead, withAuditedPhiRead } from "@/server/audit/phi-read";
import { encryptJson, decryptJson } from "@/server/crypto";
import { prisma } from "@/server/db/prisma";
import {
  toClinicianIntakeView,
  toFrontDeskIntakeStatus,
  toPatientIntakeView,
} from "@/server/dto/healthcare/intake-views";
import {
  ForbiddenError,
  InvalidTransitionError,
  NotFoundError,
} from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { loadAuthorizedPatient } from "@/server/policy/authorize-patient";
import type {
  AmendIntakeInput,
  ClinicalPayloadInput,
  CreateIntakeInput,
  UpdateIntakeInput,
} from "@/shared/schemas";

function canonicalClinical(clinical: ClinicalPayloadInput): string {
  const ordered = {
    allergies: clinical.allergies,
    history: clinical.history,
    medications: clinical.medications,
    reasonForVisit: clinical.reasonForVisit,
    symptoms: clinical.symptoms,
  };
  return JSON.stringify(ordered);
}

function contentHashOf(clinical: ClinicalPayloadInput): string {
  return createHash("sha256").update(canonicalClinical(clinical)).digest("hex");
}

const EMPTY_DRAFT_CLINICAL: ClinicalPayloadInput = {
  reasonForVisit: "Pending",
  symptoms: [],
  medications: [],
  allergies: [],
  history: "",
};

export type IntakeVersionSummary = {
  id: string;
  versionNo: number;
  status: string;
  submittedAt: string | null;
};

export async function createIntake(
  user: SessionUser,
  body: CreateIntakeInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "PATIENT") throw new ForbiddenError();
  const appt = await prisma.appointment.findUnique({
    where: { id: body.appointmentId },
    include: { patient: true },
  });
  if (!appt || appt.patient.userId !== user.id) throw new NotFoundError();
  if (appt.status !== "SCHEDULED" && appt.status !== "CHECKED_IN") {
    throw new InvalidTransitionError("appointment_not_ready");
  }

  const existing = await prisma.intakeForm.findFirst({
    where: { appointmentId: appt.id },
    orderBy: { versionNo: "desc" },
  });
  if (existing) {
    if (existing.status === "DRAFT") {
      return getIntake(user, existing.id, opts);
    }
    throw new InvalidTransitionError("intake_exists");
  }

  const id = randomUUID();
  const enc = encryptJson(body.clinical, id);
  const hash = contentHashOf(body.clinical);

  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.intakeForm.create({
      data: {
        id,
        patientId: appt.patientId,
        appointmentId: appt.id,
        versionNo: 1,
        status: "DRAFT",
        clinicalEnc: enc,
        contentHash: hash,
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "INTAKE_CREATED",
      resourceType: "intake",
      resourceId: id,
      patientId: appt.patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return row;
  });

  return toPatientIntakeView({
    id: created.id,
    status: created.status,
    versionNo: created.versionNo,
    submittedAt: created.submittedAt,
    clinical: body.clinical,
  });
}

/**
 * Load the current intake for an appointment; create a DRAFT when the visit is
 * SCHEDULED/CHECKED_IN and none exists yet (H19 page bootstrap).
 */
export async function ensureIntakeForAppointment(
  user: SessionUser,
  appointmentId: string,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "PATIENT") throw new ForbiddenError();
  const appt = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { patient: true },
  });
  if (!appt || appt.patient.userId !== user.id) throw new NotFoundError();

  const latest = await prisma.intakeForm.findFirst({
    where: { appointmentId },
    orderBy: { versionNo: "desc" },
  });

  if (latest) {
    return getIntake(user, latest.id, opts);
  }

  if (appt.status !== "SCHEDULED" && appt.status !== "CHECKED_IN") {
    return null;
  }

  return createIntake(
    user,
    { appointmentId, clinical: EMPTY_DRAFT_CLINICAL },
    opts,
  );
}

/** Version chain for an appointment (metadata only — no clinical). */
export async function listIntakeVersionsForAppointment(
  user: SessionUser,
  appointmentId: string,
): Promise<IntakeVersionSummary[]> {
  if (user.role !== "PATIENT") throw new ForbiddenError();
  const appt = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { patient: true },
  });
  if (!appt || appt.patient.userId !== user.id) throw new NotFoundError();

  const rows = await prisma.intakeForm.findMany({
    where: { appointmentId },
    select: { id: true, versionNo: true, status: true, submittedAt: true },
    orderBy: { versionNo: "desc" },
  });

  return rows.map((r) => ({
    id: r.id,
    versionNo: r.versionNo,
    status: r.status,
    submittedAt: r.submittedAt?.toISOString() ?? null,
  }));
}

export async function updateIntake(
  user: SessionUser,
  id: string,
  body: UpdateIntakeInput,
  opts: { requestId: string; ip?: string | null },
) {
  const row = await prisma.intakeForm.findUnique({
    where: { id },
    include: { patient: true },
  });
  if (!row || row.patient.userId !== user.id) throw new NotFoundError();
  if (row.status !== "DRAFT") throw new InvalidTransitionError("immutable");

  const enc = encryptJson(body.clinical, id);
  const hash = contentHashOf(body.clinical);
  const fieldNames = Object.keys(body.clinical);

  await prisma.$transaction(async (tx) => {
    await tx.intakeForm.update({
      where: { id },
      data: { clinicalEnc: enc, contentHash: hash },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "INTAKE_UPDATED",
      resourceType: "intake",
      resourceId: id,
      patientId: row.patientId,
      outcome: "ALLOW",
      fieldNames,
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });

  return toPatientIntakeView({
    id,
    status: "DRAFT",
    versionNo: row.versionNo,
    submittedAt: null,
    clinical: body.clinical,
  });
}

export async function submitIntake(
  user: SessionUser,
  id: string,
  opts: { requestId: string; ip?: string | null },
) {
  const row = await prisma.intakeForm.findUnique({
    where: { id },
    include: { patient: true },
  });
  if (!row || row.patient.userId !== user.id) throw new NotFoundError();
  if (row.status !== "DRAFT") throw new InvalidTransitionError("immutable");

  const clinical = decryptJson<ClinicalPayloadInput>(row.clinicalEnc, id);
  const hash = contentHashOf(clinical);

  await prisma.$transaction(async (tx) => {
    await tx.intakeForm.update({
      where: { id },
      data: { status: "SUBMITTED", submittedAt: new Date(), contentHash: hash },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "INTAKE_SUBMITTED",
      resourceType: "intake",
      resourceId: id,
      patientId: row.patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });

  return { id, status: "SUBMITTED", contentHash: hash };
}

export async function getIntake(
  user: SessionUser,
  id: string,
  opts: { requestId: string; ip?: string | null },
) {
  const row = await prisma.intakeForm.findUnique({ where: { id } });
  if (!row) throw new NotFoundError();

  const { access } = await loadAuthorizedPatient(user, "intake:read", row.patientId, opts);

  if (user.role === "FRONT_DESK") {
    return withAuditedPhiRead(
      () =>
        auditRead(user, row.patientId, ["intake"], {
          requestId: opts.requestId,
          ip: opts.ip,
          resourceType: "intake",
          resourceId: id,
        }),
      async () =>
        toFrontDeskIntakeStatus({
          id: row.id,
          status: row.status,
          submittedAt: row.submittedAt,
        }),
    );
  }

  if (user.role === "PATIENT") {
    if (!access.isSelf) throw new NotFoundError();
  } else if (user.role === "CLINICIAN") {
    if (!access.careTeamActive && !access.emergencyActive) throw new NotFoundError();
  } else {
    throw new NotFoundError();
  }

  const clinical = decryptJson<ClinicalPayloadInput>(row.clinicalEnc, id);

  return withAuditedPhiRead(
    () =>
      auditRead(user, row.patientId, ["intake"], {
        requestId: opts.requestId,
        ip: opts.ip,
        emergency: access.emergencyActive,
        resourceType: "intake",
        resourceId: id,
      }),
    async () => {
      if (user.role === "PATIENT") {
        return toPatientIntakeView({
          id: row.id,
          status: row.status,
          versionNo: row.versionNo,
          submittedAt: row.submittedAt,
          clinical,
        });
      }
      return toClinicianIntakeView({
        id: row.id,
        status: row.status,
        versionNo: row.versionNo,
        submittedAt: row.submittedAt,
        clinical,
        contentHash: row.contentHash,
      });
    },
  );
}

export async function reviewIntake(
  user: SessionUser,
  id: string,
  opts: { requestId: string; ip?: string | null },
) {
  const row = await prisma.intakeForm.findUnique({ where: { id } });
  if (!row) throw new NotFoundError();
  await loadAuthorizedPatient(user, "intake:review", row.patientId, opts);
  if (row.status !== "SUBMITTED") throw new InvalidTransitionError();

  await prisma.$transaction(async (tx) => {
    await tx.intakeForm.update({
      where: { id },
      data: { status: "REVIEWED", reviewedById: user.id, reviewedAt: new Date() },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "INTAKE_REVIEWED",
      resourceType: "intake",
      resourceId: id,
      patientId: row.patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });
  return { id, status: "REVIEWED" };
}

export async function amendIntake(
  user: SessionUser,
  id: string,
  body: AmendIntakeInput,
  opts: { requestId: string; ip?: string | null },
) {
  const row = await prisma.intakeForm.findUnique({ where: { id } });
  if (!row) throw new NotFoundError();
  await loadAuthorizedPatient(user, "intake:amend", row.patientId, opts);
  if (row.status !== "SUBMITTED" && row.status !== "REVIEWED") {
    throw new InvalidTransitionError();
  }

  const newId = randomUUID();
  const enc = encryptJson(body.clinical, newId);
  const hash = contentHashOf(body.clinical);

  const created = await prisma.$transaction(async (tx) => {
    const next = await tx.intakeForm.create({
      data: {
        id: newId,
        patientId: row.patientId,
        appointmentId: row.appointmentId,
        versionNo: row.versionNo + 1,
        status: "SUBMITTED",
        clinicalEnc: enc,
        contentHash: hash,
        supersedesId: row.id,
        submittedAt: new Date(),
        amendReason: body.reason,
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "INTAKE_AMENDED",
      resourceType: "intake",
      resourceId: newId,
      patientId: row.patientId,
      outcome: "ALLOW",
      reason: body.reason,
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return next;
  });

  return {
    id: created.id,
    versionNo: created.versionNo,
    supersedesId: row.id,
    contentHash: hash,
  };
}

export { contentHashOf, canonicalClinical };
