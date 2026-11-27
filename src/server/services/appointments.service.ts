import "server-only";

import { randomUUID } from "node:crypto";
import { write } from "@/server/audit/audit";
import { auditList, withAuditedPhiRead } from "@/server/audit/phi-read";
import { prisma } from "@/server/db/prisma";
import {
  ConflictError,
  ForbiddenError,
  InvalidTransitionError,
  NotFoundError,
  ValidationFailedError,
} from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { appointmentsFor } from "@/server/policy/authorize-patient";
import {
  nextAppointmentStatus,
  roleMayPerform,
  type AppointmentAction,
  type AppointmentStatus,
} from "@/server/policy/appointment-transitions";
import type {
  AppointmentListQueryInput,
  CreateAppointmentInput,
  UpdateAppointmentInput,
} from "@/shared/schemas";
import { recordEmail } from "@/server/vendors/email-adapter";

function listDto(
  user: SessionUser,
  row: {
    id: string;
    scheduledAt: Date;
    durationMin: number;
    visitType: string;
    status: string;
    version: number;
    clinicianId: string;
    patient: { id: string; mrn: string; legalName: string };
  },
) {
  if (user.role === "FRONT_DESK") {
    // Visit type is a neutral operational code (H22) — not a clinical reason.
    return {
      id: row.id,
      scheduledAt: row.scheduledAt.toISOString(),
      durationMin: row.durationMin,
      visitType: row.visitType,
      status: row.status,
      clinicianId: row.clinicianId,
      patient: { id: row.patient.id, mrn: row.patient.mrn, legalName: row.patient.legalName },
      version: row.version,
    };
  }
  return {
    id: row.id,
    scheduledAt: row.scheduledAt.toISOString(),
    durationMin: row.durationMin,
    visitType: row.visitType,
    status: row.status,
    clinicianId: row.clinicianId,
    patient: { id: row.patient.id, mrn: row.patient.mrn, legalName: row.patient.legalName },
    version: row.version,
  };
}

/** Single appointment for page reads — same 404 for missing / invisible (H18-T3). */
export async function getAppointment(
  user: SessionUser,
  id: string,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role === "ADMIN" || user.role === "PRIVACY_OFFICER") throw new ForbiddenError();

  const row = await prisma.appointment.findUnique({
    where: { id },
    include: { patient: { select: { id: true, mrn: true, legalName: true, userId: true } } },
  });
  if (!row) throw new NotFoundError();
  if (user.role === "PATIENT" && row.patient.userId !== user.id) throw new NotFoundError();
  if (user.role === "CLINICIAN" && row.clinicianId !== user.id) throw new NotFoundError();

  return withAuditedPhiRead(
    () =>
      auditList(user, [row.patient.id], ["appointments"], {
        requestId: opts.requestId,
        ip: opts.ip,
        resourceType: "appointment",
        resourceId: id,
      }),
    async () => listDto(user, row),
  );
}

export async function listAppointments(
  user: SessionUser,
  query: AppointmentListQueryInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role === "ADMIN" || user.role === "PRIVACY_OFFICER") throw new ForbiddenError();

  const where: Record<string, unknown> = { ...appointmentsFor(user) };
  if (query.clinicianId) where.clinicianId = query.clinicianId;
  if (query.status) where.status = query.status;
  if (query.date) {
    const start = new Date(query.date + "T00:00:00.000Z");
    const end = new Date(query.date + "T23:59:59.999Z");
    where.scheduledAt = { gte: start, lte: end };
  } else if (query.from || query.to) {
    where.scheduledAt = {
      ...(query.from ? { gte: new Date(query.from) } : {}),
      ...(query.to ? { lte: new Date(query.to) } : {}),
    };
  }

  const take = Math.min(query.size, 50);
  const skip = (query.page - 1) * take;
  const [items, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      skip,
      take,
      orderBy: { scheduledAt: "asc" },
      include: { patient: { select: { id: true, mrn: true, legalName: true } } },
    }),
    prisma.appointment.count({ where }),
  ]);

  const patientIds = [...new Set(items.map((i) => i.patient.id))];

  return withAuditedPhiRead(
    () =>
      auditList(user, patientIds, ["appointments"], {
        requestId: opts.requestId,
        ip: opts.ip,
        resourceType: "appointment",
      }),
    async () => ({
      items: items.map((i) => listDto(user, i)),
      page: query.page,
      size: take,
      total,
    }),
  );
}

export async function createAppointment(
  user: SessionUser,
  body: CreateAppointmentInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "FRONT_DESK" && user.role !== "PATIENT") throw new ForbiddenError();

  if (user.role === "PATIENT") {
    const me = await prisma.patient.findFirst({ where: { userId: user.id } });
    if (!me || me.id !== body.patientId) throw new ForbiddenError();
  }

  const clinician = await prisma.user.findUnique({ where: { id: body.clinicianId } });
  if (!clinician || clinician.role !== "CLINICIAN" || !clinician.isActive) {
    throw new ValidationFailedError([{ path: "clinicianId", issue: "must_be_active_clinician" }]);
  }

  const status = user.role === "PATIENT" ? "REQUESTED" : "SCHEDULED";
  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.appointment.create({
      data: {
        id: randomUUID(),
        patientId: body.patientId,
        clinicianId: body.clinicianId,
        scheduledAt: new Date(body.scheduledAt),
        durationMin: body.durationMin,
        visitType: body.visitType,
        status,
      },
      include: { patient: { select: { id: true, mrn: true, legalName: true } } },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "APPOINTMENT_CREATED",
      resourceType: "appointment",
      resourceId: row.id,
      patientId: body.patientId,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return row;
  });

  return listDto(user, created);
}

export async function updateAppointment(
  user: SessionUser,
  id: string,
  body: UpdateAppointmentInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "FRONT_DESK") throw new ForbiddenError();
  const current = await prisma.appointment.findUnique({
    where: { id },
    include: { patient: { select: { id: true, mrn: true, legalName: true } } },
  });
  if (!current) throw new NotFoundError();
  if (current.version !== body.version) throw new ConflictError("stale_version");

  const data: Record<string, unknown> = { version: { increment: 1 } };
  if (body.scheduledAt) data.scheduledAt = new Date(body.scheduledAt);
  if (body.durationMin !== undefined) data.durationMin = body.durationMin;
  if (body.visitType) data.visitType = body.visitType;
  if (body.clinicianId) {
    const clinician = await prisma.user.findUnique({ where: { id: body.clinicianId } });
    if (!clinician || clinician.role !== "CLINICIAN" || !clinician.isActive) {
      throw new ValidationFailedError([{ path: "clinicianId", issue: "must_be_active_clinician" }]);
    }
    data.clinicianId = body.clinicianId;
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.appointment.update({
        where: { id, version: body.version },
        data,
        include: { patient: { select: { id: true, mrn: true, legalName: true } } },
      });
      await write(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "APPOINTMENT_UPDATED",
        resourceType: "appointment",
        resourceId: id,
        patientId: row.patientId,
        outcome: "ALLOW",
        ip: opts.ip,
        requestId: opts.requestId,
      });
      return row;
    });
    return listDto(user, updated);
  } catch {
    throw new ConflictError("stale_version");
  }
}

export async function transitionAppointment(
  user: SessionUser,
  id: string,
  action: AppointmentAction,
  opts: { requestId: string; ip?: string | null },
) {
  const current = await prisma.appointment.findUnique({
    where: { id },
    include: { patient: { select: { id: true, mrn: true, legalName: true, userId: true } } },
  });
  if (!current) throw new NotFoundError();

  if (user.role === "PATIENT" && current.patient.userId !== user.id) throw new NotFoundError();
  if (user.role === "CLINICIAN" && current.clinicianId !== user.id) {
    // still allow if care team? Spec: clinician completes — own appointment
    throw new ForbiddenError();
  }

  // Wrong role → 403 (audited by withApi); right role, wrong state → 409.
  if (!roleMayPerform(action, user.role)) throw new ForbiddenError();
  const next = nextAppointmentStatus(
    current.status as AppointmentStatus,
    action,
    user.role,
  );
  if (!next) throw new InvalidTransitionError();

  const updated = await prisma.$transaction(async (tx) => {
    // CAS on status + version so concurrent transitions cannot both succeed.
    const cas = await tx.appointment.updateMany({
      where: { id, status: current.status, version: current.version },
      data: { status: next, version: { increment: 1 } },
    });
    if (cas.count !== 1) throw new ConflictError("stale_version");
    const row = await tx.appointment.findUniqueOrThrow({
      where: { id },
      include: { patient: { select: { id: true, mrn: true, legalName: true } } },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "APPOINTMENT_STATUS_CHANGED",
      resourceType: "appointment",
      resourceId: id,
      patientId: row.patientId,
      outcome: "ALLOW",
      reason: `${current.status}->${next}`,
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return row;
  });

  return listDto(user, updated);
}

/** Reminder stub — template must contain NO PHI. */
export async function sendAppointmentReminder(appointmentId: string): Promise<void> {
  const appt = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!appt) return;
  await recordEmail({
    toUserId: appt.patientId,
    template: "appointment_reminder",
    body: "You have an upcoming appointment. Please sign in to the patient portal for details.",
    portalPath: "/portal",
  });
}
