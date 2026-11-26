import { afterAll, beforeAll, beforeEach } from "vitest";
import { PrismaClient, type AuditAction, type DocumentCategory, type Patient, type User } from "@prisma/client";
import { encrypt } from "@/server/crypto";
import { createTestLogger } from "@/server/logging";
import { resetRateLimits } from "@/server/http/rate-limit";
import { applyTestEnv } from "../../helpers/test-env";
import { ORIGIN, ensureUser, loginAs } from "../../helpers/auth";

applyTestEnv();

export const CANARY_NID = "NID-CANARY-93827";
export const CANARY_EMAIL = "canary.a@example.test";
export { ORIGIN, loginAs };

/**
 * AC baseline fixtures, re-pointed to the Week 2 healthcare model (docs/07: "where an AC targeted a
 * retired case endpoint, the test is re-pointed to the healthcare equivalent and keeps its AC ID").
 * Role names keep their Week 1 shape for readability: customer = PATIENT, team = CLINICIAN.
 * Audit rows are never deleted (the hash chain must stay intact); tests filter by actor/resource.
 */
export type FixtureUsers = {
  customerA: User;
  customerB: User;
  teamT1: User;
  teamT2: User;
  adminX: User;
  frontDesk: User;
  privacyOfficer: User;
};

export type FixturePatients = { patientA: Patient; patientB: Patient };

export function createSecurityPrisma(): PrismaClient {
  return new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
  });
}

export async function seedFixtureUsers(prisma: PrismaClient): Promise<FixtureUsers> {
  const u = async (email: string, role: "PATIENT" | "FRONT_DESK" | "CLINICIAN" | "ADMIN" | "PRIVACY_OFFICER") =>
    (await ensureUser(prisma, { email, role })).user;
  return {
    customerA: await u("a@sec.example.test", "PATIENT"),
    customerB: await u("b@sec.example.test", "PATIENT"),
    teamT1: await u("t1@sec.example.test", "CLINICIAN"),
    teamT2: await u("t2@sec.example.test", "CLINICIAN"),
    adminX: await u("admin@sec.example.test", "ADMIN"),
    frontDesk: await u("fd@sec.example.test", "FRONT_DESK"),
    privacyOfficer: await u("po@sec.example.test", "PRIVACY_OFFICER"),
  };
}

function testMrn(): string {
  return `MRN-TEST-${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
}

/** A synthetic patient; insurance member ID encrypted exactly like the app does (AAD = patient id). */
export async function makePatient(
  prisma: PrismaClient,
  opts: { userId?: string | null; legalName?: string; insuranceMemberId?: string; email?: string } = {},
): Promise<Patient> {
  const id = crypto.randomUUID();
  const member = opts.insuranceMemberId ?? "INS-TEST-4417";
  return prisma.patient.create({
    data: {
      id,
      mrn: testMrn(),
      userId: opts.userId ?? null,
      legalName: opts.legalName ?? "Security Fixture Patient",
      dateOfBirth: new Date("1990-01-01"),
      phone: "+15550001111",
      email: opts.email ?? null,
      insuranceMemberIdEnc: encrypt(member, id),
      insuranceMemberIdLast4: member.slice(-4),
    },
  });
}

/** Links a patient user to a patient record once (Patient.userId is unique). */
async function linkedPatient(prisma: PrismaClient, user: User, legalName: string): Promise<Patient> {
  const existing = await prisma.patient.findUnique({ where: { userId: user.id } });
  return existing ?? makePatient(prisma, { userId: user.id, legalName, email: user.email });
}

/** Active care-team row (idempotent per pair). */
export async function addCareTeam(prisma: PrismaClient, patientId: string, staffUserId: string, assignedById: string) {
  const active = await prisma.careTeamMember.findFirst({ where: { patientId, staffUserId, active: true } });
  return (
    active ??
    prisma.careTeamMember.create({ data: { patientId, staffUserId, relation: "PRIMARY", assignedById } })
  );
}

export async function makeClinicalDocument(
  prisma: PrismaClient,
  patientId: string,
  uploadedById: string,
  opts: { category?: DocumentCategory; sharedWithPatient?: boolean; originalNameSanitised?: string } = {},
) {
  const id = crypto.randomUUID();
  return prisma.clinicalDocument.create({
    data: {
      id,
      patientId,
      category: opts.category ?? "LAB_RESULT",
      storageKey: `patients/${patientId}/${id}`,
      sha256: "a".repeat(64),
      sizeBytes: 10,
      mimeType: "application/pdf",
      originalNameSanitised: opts.originalNameSanitised ?? "result.pdf",
      scanStatus: "CLEAN",
      uploadedById,
      sharedWithPatient: opts.sharedWithPatient ?? false,
    },
  });
}

export async function makeAppointment(
  prisma: PrismaClient,
  patientId: string,
  clinicianId: string,
  status = "SCHEDULED",
) {
  return prisma.appointment.create({
    data: {
      patientId,
      clinicianId,
      scheduledAt: new Date(Date.now() + 86_400_000),
      durationMin: 30,
      visitType: "FOLLOW_UP",
      status,
    },
  });
}

/** ACCESS_DENIED rows for one actor (optionally one resource), newest first. */
export async function deniedFor(prisma: PrismaClient, actorId: string, resourceId?: string) {
  return prisma.auditEvent.findMany({
    where: { action: "ACCESS_DENIED", actorId, ...(resourceId ? { resourceId } : {}) },
    orderBy: { at: "desc" },
  });
}

export async function auditEventsFor(
  prisma: PrismaClient,
  where: { action?: AuditAction; actorId?: string; resourceId?: string; patientId?: string },
) {
  return prisma.auditEvent.findMany({ where, orderBy: { at: "desc" } });
}

export function captureLogs() {
  return createTestLogger();
}

export function setupSecurityFixtures() {
  const prisma = createSecurityPrisma();
  let users!: FixtureUsers;
  let patients!: FixturePatients;

  beforeAll(async () => {
    await prisma.$connect();
    users = await seedFixtureUsers(prisma);
    patients = {
      patientA: await linkedPatient(prisma, users.customerA, "Security Patient A"),
      patientB: await linkedPatient(prisma, users.customerB, "Security Patient B"),
    };
    await addCareTeam(prisma, patients.patientA.id, users.teamT1.id, users.adminX.id);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(() => {
    resetRateLimits();
  });

  return {
    prisma,
    get users() {
      return users;
    },
    get patients() {
      return patients;
    },
  };
}

export const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n", "utf8");
export const EXE_AS_PDF = Buffer.from("MZ\x90\x00fake-exe-content-padded", "utf8");
export const SVG_SCRIPT = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
  "utf8",
);

export function formWithFile(name: string, buffer: Buffer, type = "application/pdf"): FormData {
  const fd = new FormData();
  fd.append("file", new File([Uint8Array.from(buffer)], name, { type }));
  return fd;
}
