import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { write } from "@/server/audit/audit";
import { auditList, auditRead, withAuditedPhiRead } from "@/server/audit/phi-read";
import { hashSearchTerm } from "@/server/audit/search-hmac";
import { getEnv } from "@/server/config/env";
import { decrypt, encrypt, last4 } from "@/server/crypto";
import { prisma } from "@/server/db/prisma";
import {
  toAdminPatientRef,
  toClinicianPatientView,
  toFrontDeskPatientView,
  toPatientSelfView,
  toPrivacyPatientRef,
} from "@/server/dto/healthcare/patient-views";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationFailedError,
} from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { loadAuthorizedPatient, patientsForClinician } from "@/server/policy/authorize-patient";
import { canHealth } from "@/server/policy/healthcare";
import type {
  CreatePatientInput,
  PatientSearchInput,
  RevealInsuranceInput,
  UpdatePatientFrontDeskInput,
  UpdatePatientSelfInput,
} from "@/shared/schemas";

function patientDto(user: SessionUser, p: Parameters<typeof toFrontDeskPatientView>[0]) {
  if (user.role === "PATIENT") return toPatientSelfView(p);
  if (user.role === "FRONT_DESK") return toFrontDeskPatientView(p);
  if (user.role === "CLINICIAN") return toClinicianPatientView(p);
  if (user.role === "ADMIN") return toAdminPatientRef(p);
  if (user.role === "PRIVACY_OFFICER") return toPrivacyPatientRef(p);
  throw new ForbiddenError();
}

async function nextTestMrn(): Promise<string> {
  const count = await prisma.patient.count();
  const n = String(count + 1).padStart(6, "0");
  return `MRN-TEST-${n}`;
}

export async function createPatient(
  user: SessionUser,
  body: CreatePatientInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (!canHealth(user, "patient:create", {}, { careTeamActive: false, emergencyActive: false, isSelf: false, vendorAiAllowed: false })) {
    throw new ForbiddenError();
  }
  const id = randomUUID();
  const env = getEnv();
  const mrn = env.NODE_ENV === "production" ? `MRN-${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}` : await nextTestMrn();

  const insuranceEnc = body.insuranceMemberId ? encrypt(body.insuranceMemberId, id) : null;
  const insuranceLast4 = body.insuranceMemberId ? last4(body.insuranceMemberId) : null;
  const emergencyEnc = body.emergencyContact
    ? encrypt(JSON.stringify(body.emergencyContact), id)
    : null;

  const created = await prisma.$transaction(async (tx) => {
    const p = await tx.patient.create({
      data: {
        id,
        mrn,
        userId: body.linkUserId ?? null,
        legalName: body.legalName,
        dateOfBirth: new Date(body.dateOfBirth + "T00:00:00.000Z"),
        phone: body.phone ?? null,
        email: body.email ?? null,
        address: body.address ? (body.address as Prisma.InputJsonValue) : undefined,
        insuranceMemberIdEnc: insuranceEnc,
        insuranceMemberIdLast4: insuranceLast4,
        emergencyContactEnc: emergencyEnc,
        status: "ACTIVE",
      },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "PATIENT_CREATED",
      resourceType: "patient",
      resourceId: p.id,
      patientId: p.id,
      outcome: "ALLOW",
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return p;
  });

  return patientDto(user, created);
}

export async function searchPatients(
  user: SessionUser,
  body: PatientSearchInput,
  opts: { requestId: string; ip?: string | null },
) {
  if (
    !canHealth(user, "patient:search", {}, {
      careTeamActive: false,
      emergencyActive: false,
      isSelf: false,
      vendorAiAllowed: false,
    })
  ) {
    throw new ForbiddenError();
  }

  const termForHmac = body.mrn ?? `${body.name ?? ""}|${body.dob ?? ""}`;
  const queryHmac = hashSearchTerm(termForHmac);

  const where: Record<string, unknown> = {};
  if (body.mrn) {
    where.mrn = body.mrn;
  } else {
    where.legalName = { contains: body.name, mode: "insensitive" };
    where.dateOfBirth = new Date(body.dob! + "T00:00:00.000Z");
  }
  if (user.role === "CLINICIAN") {
    Object.assign(where, patientsForClinician(user.id));
  }

  const rows = await prisma.patient.findMany({
    where,
    take: 20,
    orderBy: { legalName: "asc" },
    select: {
      id: true,
      mrn: true,
      legalName: true,
      dateOfBirth: true,
    },
  });

  await prisma.$transaction(async (tx) => {
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "PATIENT_SEARCHED",
      resourceType: "patient",
      outcome: "ALLOW",
      reason: queryHmac,
      fieldNames: [`resultCount:${rows.length}`],
      ip: opts.ip,
      requestId: opts.requestId,
    });
    await auditList(
      user,
      rows.map((r) => r.id),
      ["demographics"],
      { requestId: opts.requestId, ip: opts.ip },
      tx,
    );
  });

  return rows.map((r) => ({
    id: r.id,
    legalName: r.legalName,
    mrn: r.mrn,
    ...(user.role === "FRONT_DESK"
      ? { dateOfBirth: r.dateOfBirth.toISOString().slice(0, 10) }
      : {}),
  }));
}

export async function getPatient(
  user: SessionUser,
  patientId: string,
  opts: { requestId: string; ip?: string | null },
) {
  const { access } = await loadAuthorizedPatient(user, "patient:read:demographics", patientId, opts);
  const p = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!p) throw new NotFoundError();

  return withAuditedPhiRead(
    () =>
      auditRead(user, patientId, ["demographics"], {
        requestId: opts.requestId,
        ip: opts.ip,
        emergency: access.emergencyActive,
      }),
    async () => patientDto(user, p),
  );
}

export async function getMyPatient(
  user: SessionUser,
  opts: { requestId: string; ip?: string | null },
) {
  if (user.role !== "PATIENT") throw new ForbiddenError();
  const p = await prisma.patient.findFirst({ where: { userId: user.id } });
  if (!p) throw new NotFoundError();
  return getPatient(user, p.id, opts);
}

export async function updatePatient(
  user: SessionUser,
  patientId: string,
  body: UpdatePatientFrontDeskInput | UpdatePatientSelfInput,
  opts: { requestId: string; ip?: string | null },
) {
  await loadAuthorizedPatient(user, "patient:update:demographics", patientId, opts);
  const current = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!current) throw new NotFoundError();
  if (current.version !== body.version) throw new ConflictError("stale_version");

  if (user.role === "PATIENT") {
    const banned = ["legalName", "dateOfBirth", "insuranceMemberId", "emergencyContact"] as const;
    for (const key of banned) {
      if (Object.prototype.hasOwnProperty.call(body, key)) {
        throw new ValidationFailedError([{ path: key, issue: "forbidden_field" }]);
      }
    }
  }

  const data: Record<string, unknown> = { version: { increment: 1 } };
  const changed: string[] = [];
  const b = body as UpdatePatientFrontDeskInput;

  if (user.role === "FRONT_DESK") {
    if (b.legalName !== undefined) {
      data.legalName = b.legalName;
      changed.push("legalName");
    }
    if (b.dateOfBirth !== undefined) {
      data.dateOfBirth = new Date(b.dateOfBirth + "T00:00:00.000Z");
      changed.push("dateOfBirth");
    }
    if (b.insuranceMemberId !== undefined) {
      data.insuranceMemberIdEnc = encrypt(b.insuranceMemberId, patientId);
      data.insuranceMemberIdLast4 = last4(b.insuranceMemberId);
      changed.push("insuranceMemberId");
    }
    if (b.emergencyContact !== undefined) {
      data.emergencyContactEnc = encrypt(JSON.stringify(b.emergencyContact), patientId);
      changed.push("emergencyContact");
    }
  }
  if (b.phone !== undefined) {
    data.phone = b.phone;
    changed.push("phone");
  }
  if (b.email !== undefined) {
    data.email = b.email;
    changed.push("email");
  }
  if (b.address !== undefined) {
    data.address = b.address === null ? Prisma.DbNull : b.address;
    changed.push("address");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.patient.update({
      where: { id: patientId, version: body.version },
      data,
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "PATIENT_UPDATED",
      resourceType: "patient",
      resourceId: patientId,
      patientId,
      outcome: "ALLOW",
      fieldNames: changed,
      ip: opts.ip,
      requestId: opts.requestId,
    });
    return row;
  }).catch(async (err: unknown) => {
    const again = await prisma.patient.findUnique({ where: { id: patientId } });
    if (again && again.version !== body.version) throw new ConflictError("stale_version");
    throw err;
  });

  return patientDto(user, updated);
}

export async function revealInsurance(
  user: SessionUser,
  patientId: string,
  body: RevealInsuranceInput,
  opts: { requestId: string; ip?: string | null },
) {
  await loadAuthorizedPatient(user, "patient:reveal:insurance", patientId, opts);
  const p = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!p?.insuranceMemberIdEnc) throw new NotFoundError();

  await prisma.$transaction(async (tx) => {
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "INSURANCE_REVEALED",
      resourceType: "patient",
      resourceId: patientId,
      patientId,
      outcome: "ALLOW",
      reason: body.reason,
      ip: opts.ip,
      requestId: opts.requestId,
    });
  });

  return {
    insuranceMemberId: decrypt(p.insuranceMemberIdEnc, patientId),
    last4: p.insuranceMemberIdLast4,
  };
}

/** Stable hash helper exported for tests that need deterministic MRN probes. */
export function hashProbe(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
