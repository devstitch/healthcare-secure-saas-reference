import { PrismaClient, Role, Status, ScanStatus, DocumentCategory } from "@prisma/client";
import { faker } from "@faker-js/faker";
import { createHash, randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";
// Real field encryption (F-24): the same AES-256-GCM + AAD=caseId path the app uses, so seeded
// national IDs can be revealed. The module imports "server-only"; the seed runs with
// `--conditions=react-server` (package.json "prisma.seed"), which makes that import a no-op.
import { encrypt } from "../src/server/crypto/field-crypto";
// Real objects in the private bucket (FH-10): seeded documents must exist in storage with the
// matching SHA-256, or the integrity job correctly flags every seeded document.
import { putObject } from "../src/server/storage/s3";

/**
 * Synthetic seed data — development and test databases only.
 *
 * Every guard runs BEFORE the first database call (F-23):
 *  1. NODE_ENV must be exactly "development" or "test" (production and unset are refused).
 *  2. SEED_PASSWORD must be set (>= 12 chars) — no committed or default password (F-07).
 *  3. The target database name must end in "_dev" or "_test".
 * Data is only wiped (including the append-only AuditEvent table) when NODE_ENV=test. In
 * development the seed refuses to touch a database that already has users, so it never deletes
 * audit history outside tests.
 * Passwords are Argon2id (same params as src/server/auth/password.ts) and are never printed.
 */
function refuse(message: string): never {
  console.error(`Seed refused: ${message}`);
  process.exit(1);
}

const mode = process.env.NODE_ENV;
if (mode === "production") refuse("it never runs when NODE_ENV=production");
if (mode !== "development" && mode !== "test") {
  refuse(`NODE_ENV must be "development" or "test" (got ${mode ? `"${mode}"` : "nothing"})`);
}

const password = process.env.SEED_PASSWORD;
if (!password || password.length < 12) {
  refuse("SEED_PASSWORD must be set (min 12 characters) before seeding");
}

const databaseUrl = process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) refuse("DATABASE_MIGRATOR_URL (or DATABASE_URL) is not set");
let databaseName = "";
try {
  databaseName = decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//, ""));
} catch {
  refuse("the database URL is not a valid URL");
}
if (!/_(dev|test)$/.test(databaseName)) {
  refuse(`the database name must end in "_dev" or "_test" (got "${databaseName}")`);
}

const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

async function hashPassword(password: string): Promise<string> {
  return hash(password, {
    type: argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

function nationalId(): string {
  return `TEST-${faker.string.numeric(4)}-${faker.string.numeric(4)}`;
}

const APPOINTMENT_STATUSES = [
  "REQUESTED",
  "SCHEDULED",
  "CHECKED_IN",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
] as const;

const INTAKE_STATUSES = ["DRAFT", "SUBMITTED", "REVIEWED"] as const;

function canonicalClinical(medications: string): string {
  return JSON.stringify({
    allergies: "none recorded",
    history: "synthetic history",
    medications,
    reason: "synthetic visit",
    symptoms: "synthetic symptoms",
  });
}

/** Healthcare personas from docs/healthcare/13 §4. Synthetic only. */
async function seedHealthcare(passwordHash: string): Promise<void> {
  const account = (email: string, role: Role, displayName: string) =>
    prisma.user.create({ data: { email, passwordHash, role, displayName } });

  const ptAUser = await account("pt-a@example.test", Role.PATIENT, "PT-A");
  const ptBUser = await account("pt-b@example.test", Role.PATIENT, "PT-B");
  const ptCUser = await account("pt-c@example.test", Role.PATIENT, "PT-C");
  const fd1 = await account("fd-1@example.test", Role.FRONT_DESK, "FD-1");
  const cl1 = await account("cl-1@example.test", Role.CLINICIAN, "CL-1");
  const cl2 = await account("cl-2@example.test", Role.CLINICIAN, "CL-2");
  const ad1 = await account("ad-1@example.test", Role.ADMIN, "AD-1");
  await account("po-1@example.test", Role.PRIVACY_OFFICER, "PO-1");

  const personas = [
    {
      userId: ptAUser.id,
      mrn: "MRN-TEST-000001",
      legalName: "PHI-CANARY-NAME",
      email: "pt-a@example.test",
      phone: "+15555550196",
    },
    {
      userId: ptBUser.id,
      mrn: "MRN-TEST-000002",
      legalName: "PT-B Synthetic",
      email: "pt-b@example.test",
      phone: "+15555550197",
    },
    {
      userId: ptCUser.id,
      mrn: "MRN-CANARY-000001",
      legalName: "PT-C Synthetic",
      email: "pt-c@example.test",
      phone: "+15555550198",
    },
  ];

  const patients = [];
  for (const p of personas) {
    const id = randomUUID();
    const memberId = `TEST-INS-${p.mrn.slice(-4)}`;
    patients.push(
      await prisma.patient.create({
        data: {
          id,
          mrn: p.mrn,
          userId: p.userId,
          legalName: p.legalName,
          dateOfBirth: new Date("1990-01-15T00:00:00.000Z"),
          phone: p.phone,
          email: p.email,
          address: { line1: "1 Synthetic Road", city: "Springfield", country: "US" },
          insuranceMemberIdEnc: encrypt(memberId, id),
          insuranceMemberIdLast4: memberId.slice(-4),
          emergencyContactEnc: encrypt(
            JSON.stringify({ name: "Synthetic Contact", phone: "+15555550199" }),
            id,
          ),
          status: "ACTIVE",
        },
      }),
    );
  }

  const [ptA, ptB, ptC] = patients;
  await prisma.careTeamMember.createMany({
    data: [
      { patientId: ptA!.id, staffUserId: cl1.id, relation: "TREATING", assignedById: ad1.id },
      { patientId: ptB!.id, staffUserId: cl1.id, relation: "TREATING", assignedById: ad1.id },
      { patientId: ptC!.id, staffUserId: cl2.id, relation: "TREATING", assignedById: ad1.id },
    ],
  });

  const appointments = [];
  for (const [index, status] of APPOINTMENT_STATUSES.entries()) {
    appointments.push(
      await prisma.appointment.create({
        data: {
          patientId: ptA!.id,
          clinicianId: cl1.id,
          scheduledAt: new Date(Date.UTC(2026, 0, 10 + index, 15, 0, 0)),
          durationMin: 30,
          visitType: "FOLLOW_UP",
          status,
        },
      }),
    );
  }

  for (const [index, status] of INTAKE_STATUSES.entries()) {
    const id = randomUUID();
    const appointment = appointments[index]!;
    const clinical = canonicalClinical(index === 1 ? "PHI-CANARY-MED-7731" : "synthetic-med");
    await prisma.intakeForm.create({
      data: {
        id,
        patientId: ptA!.id,
        appointmentId: appointment.id,
        versionNo: 1,
        status,
        clinicalEnc: encrypt(clinical, id),
        contentHash: createHash("sha256").update(clinical).digest("hex"),
        submittedAt: status === "DRAFT" ? null : new Date(),
        reviewedById: status === "REVIEWED" ? cl1.id : null,
        reviewedAt: status === "REVIEWED" ? new Date() : null,
      },
    });
  }

  /** Synthetic PDF stored in the private bucket; row carries the real SHA-256 and size. */
  async function seedDocument(opts: {
    patientId: string;
    category: DocumentCategory;
    uploadedById: string;
    sharedWithPatient?: boolean;
  }) {
    const id = randomUUID();
    const bytes = Buffer.from(`%PDF-1.4
% synthetic ${opts.category} ${id}
%%EOF
`);
    const storageKey = `patients/${opts.patientId}/${id}`;
    await putObject(storageKey, bytes, "application/pdf");
    await prisma.clinicalDocument.create({
      data: {
        id,
        patientId: opts.patientId,
        category: opts.category,
        storageKey,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        sizeBytes: bytes.byteLength,
        mimeType: "application/pdf",
        originalNameSanitised: `${opts.category.toLowerCase()}.pdf`,
        scanStatus: "CLEAN",
        uploadedById: opts.uploadedById,
        sharedWithPatient: opts.sharedWithPatient ?? false,
      },
    });
  }

  for (const category of Object.values(DocumentCategory)) {
    await seedDocument({
      patientId: ptA!.id,
      category,
      uploadedById: category === "LAB_RESULT" ? cl1.id : ptAUser.id,
    });
  }

  // Clinical notes for PT-A: one note and one append-only amendment (FH-10).
  const noteId = randomUUID();
  await prisma.clinicalNote.create({
    data: { id: noteId, patientId: ptA!.id, authorId: cl1.id, bodyEnc: encrypt("Synthetic follow-up note.", noteId) },
  });
  const amendId = randomUUID();
  await prisma.clinicalNote.create({
    data: {
      id: amendId,
      patientId: ptA!.id,
      authorId: cl1.id,
      amendsId: noteId,
      bodyEnc: encrypt("Synthetic amendment: dosage clarified.", amendId),
    },
  });

  // PT-B data so isolation checks have something real to (not) see (FH-20).
  const apptB = await prisma.appointment.create({
    data: {
      patientId: ptB!.id,
      clinicianId: cl1.id,
      scheduledAt: new Date(Date.UTC(2026, 0, 20, 15, 0, 0)),
      durationMin: 30,
      visitType: "NEW_PATIENT",
      status: "SCHEDULED",
    },
  });
  const intakeBId = randomUUID();
  const clinicalB = canonicalClinical("synthetic-med-b");
  await prisma.intakeForm.create({
    data: {
      id: intakeBId,
      patientId: ptB!.id,
      appointmentId: apptB.id,
      versionNo: 1,
      status: "SUBMITTED",
      clinicalEnc: encrypt(clinicalB, intakeBId),
      contentHash: createHash("sha256").update(clinicalB).digest("hex"),
      submittedAt: new Date(),
    },
  });
  await seedDocument({ patientId: ptB!.id, category: "LAB_RESULT", uploadedById: cl1.id, sharedWithPatient: true });

  void fd1;
  void ptCUser;
}

async function main() {
  faker.seed(42);

  if (mode === "test") {
    // Test databases are disposable: full reset, children before parents.
    await prisma.auditEvent.deleteMany();
    await prisma.vendorDisclosure.deleteMany();
    await prisma.aiSummary.deleteMany();
    await prisma.clinicalDocument.deleteMany();
    await prisma.clinicalNote.deleteMany({ where: { amendsId: { not: null } } });
    await prisma.clinicalNote.deleteMany();
    await prisma.intakeForm.deleteMany({ where: { supersedesId: { not: null } } });
    await prisma.intakeForm.deleteMany();
    await prisma.appointment.deleteMany();
    await prisma.emergencyAccessGrant.deleteMany();
    await prisma.careTeamMember.deleteMany();
    await prisma.patient.deleteMany();
    await prisma.document.deleteMany();
    await prisma.caseNote.deleteMany();
    await prisma.statusChange.deleteMany();
    await prisma.session.deleteMany();
    await prisma.case.deleteMany();
    await prisma.user.deleteMany();
  } else if ((await prisma.user.count()) > 0) {
    // Development: never delete existing data or audit history.
    await prisma.$disconnect();
    refuse(
      `"${databaseName}" already has users. To start over, reset the local stack (docker compose down -v) and migrate again.`,
    );
  }

  const passwordHash = await hashPassword(password!);

  const customerA = await prisma.user.create({
    data: {
      email: "customer.a@example.test",
      passwordHash,
      role: Role.PATIENT,
      displayName: "Customer A",
    },
  });
  const customerB = await prisma.user.create({
    data: {
      email: "customer.b@example.test",
      passwordHash,
      role: Role.PATIENT,
      displayName: "Customer B",
    },
  });
  const teamT1 = await prisma.user.create({
    data: {
      email: "team.t1@example.test",
      passwordHash,
      role: Role.CLINICIAN,
      displayName: "Team T1",
    },
  });
  const teamT2 = await prisma.user.create({
    data: {
      email: "team.t2@example.test",
      passwordHash,
      role: Role.CLINICIAN,
      displayName: "Team T2",
    },
  });
  const adminX = await prisma.user.create({
    data: {
      email: "admin.x@example.test",
      passwordHash,
      role: Role.ADMIN,
      displayName: "Admin X",
    },
  });

  const statuses = Object.values(Status);
  for (const status of statuses) {
    const nid = nationalId();
    const caseId = randomUUID();
    await prisma.case.create({
      data: {
        id: caseId,
        ownerId: customerA.id,
        assignedToId: status === Status.DRAFT ? null : teamT1.id,
        status,
        fullName: faker.person.fullName(),
        dateOfBirth: faker.date.birthdate({ min: 18, max: 80, mode: "age" }),
        phone: "+15555550100",
        address: { line1: "1 Test St", city: "Springfield", country: "US" },
        nationalIdEnc: encrypt(nid, caseId),
        nationalIdLast4: nid.slice(-4),
        reason: "Synthetic seed case",
        documents: {
          create: {
            uploaderId: customerA.id,
            storageKey: `cases/seed/${status}/${faker.string.uuid()}`,
            mimeType: "application/pdf",
            sizeBytes: 1024,
            sha256: createHash("sha256").update(status).digest("hex"),
            originalNameSanitised: "id-scan.pdf",
            scanStatus: ScanStatus.CLEAN,
          },
        },
      },
    });
  }

  // One case for customer B (isolation fixture)
  const nidB = nationalId();
  const caseBId = randomUUID();
  await prisma.case.create({
    data: {
      id: caseBId,
      ownerId: customerB.id,
      status: Status.DRAFT,
      fullName: faker.person.fullName(),
      dateOfBirth: faker.date.birthdate({ min: 18, max: 80, mode: "age" }),
      phone: "+15555550101",
      address: { line1: "2 Test St", city: "Shelbyville", country: "US" },
      nationalIdEnc: encrypt(nidB, caseBId),
      nationalIdLast4: nidB.slice(-4),
      reason: "Customer B seed case",
    },
  });

  void teamT2;
  void adminX;

  await seedHealthcare(passwordHash);

  {
    // Never print the password (CodeQL js/clear-text-logging): it is whatever SEED_PASSWORD holds.
    console.log("Seeded synthetic users (sign in with the SEED_PASSWORD you set):");
    console.log("  customer.a@example.test / customer.b@example.test");
    console.log("  team.t1@example.test / team.t2@example.test");
    console.log("  admin.x@example.test");
    console.log("  pt-a@example.test / pt-b@example.test / pt-c@example.test");
    console.log("  fd-1@example.test / cl-1@example.test / cl-2@example.test");
    console.log("  ad-1@example.test / po-1@example.test");
    console.log(`  sample national ID format: ${nationalId()}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
