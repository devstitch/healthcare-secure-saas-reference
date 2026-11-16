import { PrismaClient, Role, Status, ScanStatus } from "@prisma/client";
import { faker } from "@faker-js/faker";
import { createHash, randomBytes, scryptSync } from "node:crypto";

/**
 * Seed refuses production. Passwords printed once in development only.
 * Uses a temporary scrypt hash placeholder until J8 Argon2id lands — overwritten by auth service.
 * For J4 we store an opaque hash string so the column is non-empty.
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

function hashPassword(password: string): string {
  // Placeholder until J8; format marks it as non-argon for later migration.
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `scrypt$${salt}$${hash}`;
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

  const password = `Seed-${faker.string.alphanumeric(12)}!`;
  const passwordHash = hashPassword(password);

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
    console.log("Seeded synthetic users (password printed once, local only):");
    console.log(`  shared password: ${password}`);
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
