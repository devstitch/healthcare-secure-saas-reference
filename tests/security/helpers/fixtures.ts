import { afterAll, beforeAll, beforeEach } from "vitest";
import { PrismaClient, type AuditAction, type User } from "@prisma/client";
import { encrypt } from "@/server/crypto";
import { createTestLogger } from "@/server/logging";
import { resetRateLimits } from "@/server/http/rate-limit";
import { applyTestEnv } from "../../helpers/test-env";
import { ORIGIN, ensureUser, loginAs } from "../../helpers/auth";

applyTestEnv();

export const CANARY_NID = "NID-CANARY-93827";
export const CANARY_EMAIL = "canary.a@example.test";
export { ORIGIN, loginAs };

export type FixtureUsers = {
  customerA: User;
  customerB: User;
  teamT1: User;
  teamT2: User;
  adminX: User;
};

export function createSecurityPrisma(): PrismaClient {
  return new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
  });
}

export async function seedFixtureUsers(prisma: PrismaClient): Promise<FixtureUsers> {
  const customerA = (await ensureUser(prisma, { email: "a@sec.example.test", role: "CUSTOMER" })).user;
  const customerB = (await ensureUser(prisma, { email: "b@sec.example.test", role: "CUSTOMER" })).user;
  const teamT1 = (await ensureUser(prisma, { email: "t1@sec.example.test", role: "TEAM" })).user;
  const teamT2 = (await ensureUser(prisma, { email: "t2@sec.example.test", role: "TEAM" })).user;
  const adminX = (await ensureUser(prisma, { email: "admin@sec.example.test", role: "ADMIN" })).user;
  return { customerA, customerB, teamT1, teamT2, adminX };
}

export async function makeCase(
  prisma: PrismaClient,
  ownerId: string,
  opts: {
    assignedToId?: string | null;
    status?: "DRAFT" | "SUBMITTED" | "IN_REVIEW" | "APPROVED" | "REJECTED" | "CLOSED";
    nationalId?: string;
    reason?: string;
  } = {},
) {
  const id = crypto.randomUUID();
  const nationalId = opts.nationalId ?? "AB-1234-4417";
  return prisma.case.create({
    data: {
      id,
      ownerId,
      assignedToId: opts.assignedToId ?? null,
      status: opts.status ?? "DRAFT",
      fullName: "Security Fixture",
      dateOfBirth: new Date("1990-01-01"),
      phone: "+15550001111",
      address: { line1: "1", city: "X", country: "US" },
      nationalIdEnc: encrypt(nationalId, id),
      nationalIdLast4: nationalId.slice(-4),
      reason: opts.reason ?? "security test",
    },
  });
}

export async function makeCleanDocument(
  prisma: PrismaClient,
  caseId: string,
  uploaderId: string,
  originalNameSanitised = "id.pdf",
) {
  return prisma.document.create({
    data: {
      caseId,
      uploaderId,
      storageKey: `cases/${caseId}/${crypto.randomUUID()}`,
      mimeType: "application/pdf",
      sizeBytes: 10,
      sha256: "a".repeat(64),
      originalNameSanitised,
      scanStatus: "CLEAN",
    },
  });
}

export async function auditEventsFor(
  prisma: PrismaClient,
  where: { action?: AuditAction; actorId?: string; resourceId?: string },
) {
  return prisma.auditEvent.findMany({ where, orderBy: { at: "desc" } });
}

export function captureLogs() {
  return createTestLogger();
}

export function setupSecurityFixtures() {
  const prisma = createSecurityPrisma();
  let users!: FixtureUsers;

  beforeAll(async () => {
    await prisma.$connect();
    users = await seedFixtureUsers(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    resetRateLimits();
    await prisma.auditEvent.deleteMany();
    await prisma.document.deleteMany();
    await prisma.caseNote.deleteMany();
    await prisma.statusChange.deleteMany();
    await prisma.breakGlassGrant.deleteMany();
    await prisma.session.deleteMany();
    await prisma.case.deleteMany();
  });

  return {
    prisma,
    get users() {
      return users;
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
