import { PrismaClient, Role, Status, ScanStatus } from "@prisma/client";
import { faker } from "@faker-js/faker";
import { createHash, randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";
// Real field encryption (F-24): the same AES-256-GCM + AAD=caseId path the app uses, so seeded
// national IDs can be revealed. The module imports "server-only"; the seed runs with
// `--conditions=react-server` (package.json "prisma.seed"), which makes that import a no-op.
import { encrypt } from "../src/server/crypto/field-crypto";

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

async function main() {
  faker.seed(42);

  if (mode === "test") {
    // Test databases are disposable: full reset, children before parents.
    await prisma.auditEvent.deleteMany();
    await prisma.document.deleteMany();
    await prisma.caseNote.deleteMany();
    await prisma.statusChange.deleteMany();
    await prisma.breakGlassGrant.deleteMany();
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

  {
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
