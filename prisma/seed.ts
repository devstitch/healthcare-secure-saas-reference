import { PrismaClient, Role, Status, ScanStatus } from "@prisma/client";
import { faker } from "@faker-js/faker";
import { createHash } from "node:crypto";
import { hash, argon2id } from "argon2";

/**
 * Seed refuses production. Passwords printed once in development/test only.
 * Passwords are Argon2id (same params as src/server/auth/password.ts).
 */
if (process.env.NODE_ENV === "production") {
  console.error("Seed refuses to run when NODE_ENV=production");
  process.exit(1);
}

const databaseUrl =
  process.env.DATABASE_MIGRATOR_URL ??
  process.env.DATABASE_URL ??
  "postgresql://sf_migrator:test-migrator@127.0.0.1:5433/secureflow_test";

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

async function main() {
  faker.seed(42);

  await prisma.auditEvent.deleteMany();
  await prisma.document.deleteMany();
  await prisma.caseNote.deleteMany();
  await prisma.statusChange.deleteMany();
  await prisma.breakGlassGrant.deleteMany();
  await prisma.session.deleteMany();
  await prisma.case.deleteMany();
  await prisma.user.deleteMany();

  // F-07: SEED_PASSWORD is mandatory — never fall back to a committed/default secret.
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 12) {
    console.error("SEED_PASSWORD must be set (min 12 characters) before seeding");
    process.exit(1);
  }
  const passwordHash = await hashPassword(password);

  const customerA = await prisma.user.create({
    data: {
      email: "customer.a@example.test",
      passwordHash,
      role: Role.CUSTOMER,
    },
  });
  const customerB = await prisma.user.create({
    data: {
      email: "customer.b@example.test",
      passwordHash,
      role: Role.CUSTOMER,
    },
  });
  const teamT1 = await prisma.user.create({
    data: {
      email: "team.t1@example.test",
      passwordHash,
      role: Role.TEAM,
    },
  });
  const teamT2 = await prisma.user.create({
    data: {
      email: "team.t2@example.test",
      passwordHash,
      role: Role.TEAM,
    },
  });
  const adminX = await prisma.user.create({
    data: {
      email: "admin.x@example.test",
      passwordHash,
      role: Role.ADMIN,
    },
  });

  const statuses = Object.values(Status);
  for (const status of statuses) {
    const nid = nationalId();
    await prisma.case.create({
      data: {
        ownerId: customerA.id,
        assignedToId: status === Status.DRAFT ? null : teamT1.id,
        status,
        fullName: faker.person.fullName(),
        dateOfBirth: faker.date.birthdate({ min: 18, max: 80, mode: "age" }),
        phone: "+15555550100",
        address: { line1: "1 Test St", city: "Springfield", country: "US" },
        nationalIdEnc: `v1:seed:${createHash("sha256").update(nid).digest("base64")}:tag`,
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
  await prisma.case.create({
    data: {
      ownerId: customerB.id,
      status: Status.DRAFT,
      fullName: faker.person.fullName(),
      dateOfBirth: faker.date.birthdate({ min: 18, max: 80, mode: "age" }),
      phone: "+15555550101",
      address: { line1: "2 Test St", city: "Shelbyville", country: "US" },
      nationalIdEnc: `v1:seed:${createHash("sha256").update(nidB).digest("base64")}:tag`,
      nationalIdLast4: nidB.slice(-4),
      reason: "Customer B seed case",
    },
  });

  void teamT2;
  void adminX;

  if (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") {
    // Never print the password (CodeQL js/clear-text-logging): it is whatever SEED_PASSWORD holds.
    console.log("Seeded synthetic users (sign in with the SEED_PASSWORD you set):");
    console.log("  customer.a@example.test / customer.b@example.test");
    console.log("  team.t1@example.test / team.t2@example.test");
    console.log("  admin.x@example.test");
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
