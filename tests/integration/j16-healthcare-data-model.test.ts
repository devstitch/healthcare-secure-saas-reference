import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyTestEnv } from "../helpers/test-env";
import { encrypt } from "@/server/crypto";

applyTestEnv();

const appUrl = process.env.DATABASE_URL!;
const migratorUrl = process.env.DATABASE_MIGRATOR_URL!;
const SEED_ARGS = ["--conditions=react-server", "--import", "tsx", "prisma/seed.ts"];
const SEED_PW = process.env.SEED_PASSWORD ?? "Seed-local-test-12!";

async function withClient<T>(url: string, fn: (c: Client) => Promise<T>): Promise<T> {
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

function runSeed(env: NodeJS.ProcessEnv): { status: number; output: string } {
  try {
    const output = execFileSync(process.execPath, SEED_ARGS, { cwd: process.cwd(), env, encoding: "utf8" });
    return { status: 0, output };
  } catch (error) {
    const e = error as { status?: number; stdout?: string; stderr?: string };
    return { status: e.status ?? 1, output: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

describe("J16 healthcare data model", () => {
  beforeAll(async () => {
    execFileSync(
      process.execPath,
      [require.resolve("prisma/build/index.js"), "migrate", "deploy"],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: migratorUrl },
        encoding: "utf8",
      },
    );
  }, 90_000);

  afterAll(async () => {
    // no-op
  });

  it("J16-T1 migrations apply; Role enum is healthcare; BreakGlassGrant is gone", async () => {
    await withClient(migratorUrl, async (c) => {
      const roles = await c.query<{ enumlabel: string }>(
        `SELECT e.enumlabel
           FROM pg_type t
           JOIN pg_enum e ON e.enumtypid = t.oid
          WHERE t.typname = 'Role'
          ORDER BY e.enumsortorder`,
      );
      expect(roles.rows.map((r) => r.enumlabel)).toEqual([
        "PATIENT",
        "FRONT_DESK",
        "CLINICIAN",
        "ADMIN",
        "PRIVACY_OFFICER",
      ]);

      const tables = await c.query<{ tablename: string }>(
        `SELECT tablename FROM pg_tables
          WHERE schemaname = 'public'
            AND tablename IN (
              'Patient','CareTeamMember','Appointment','IntakeForm',
              'ClinicalNote','ClinicalDocument','AiSummary',
              'EmergencyAccessGrant','VendorDisclosure','BreakGlassGrant'
            )`,
      );
      const names = tables.rows.map((r) => r.tablename).sort();
      expect(names).toEqual([
        "AiSummary",
        "Appointment",
        "CareTeamMember",
        "ClinicalDocument",
        "ClinicalNote",
        "EmergencyAccessGrant",
        "IntakeForm",
        "Patient",
        "VendorDisclosure",
      ]);
    });
  });

  it("J16-T2 as sf_app: UPDATE/DELETE audit_events and vendor_disclosures → permission denied", async () => {
    await withClient(appUrl, async (c) => {
      await expect(c.query(`UPDATE "AuditEvent" SET reason = 'x' WHERE true`)).rejects.toThrow(
        /permission denied/i,
      );
      await expect(c.query(`DELETE FROM "AuditEvent"`)).rejects.toThrow(/permission denied/i);
      await expect(
        c.query(`UPDATE "VendorDisclosure" SET status = 'BLOCKED' WHERE true`),
      ).rejects.toThrow(/permission denied/i);
      await expect(c.query(`DELETE FROM "VendorDisclosure"`)).rejects.toThrow(/permission denied/i);
    });
  });

  it("J16-T3 as sf_app: UPDATE clinical_enc on a SUBMITTED intake → error (trigger)", async () => {
    await withClient(migratorUrl, async (c) => {
      const userId = randomUUID();
      const patientId = randomUUID();
      const appointmentId = randomUUID();
      const intakeId = randomUUID();
      await c.query(
        `INSERT INTO "User" (id, email, "passwordHash", role, "displayName")
         VALUES ($1, $2, 'x', 'CLINICIAN', 'CL-J16')`,
        [userId, `cl-j16-${userId.slice(0, 8)}@example.test`],
      );
      await c.query(
        `INSERT INTO "Patient" (id, mrn, "legalName", "dateOfBirth", status, version, "updatedAt")
         VALUES ($1, $2, 'J16 Patient', '1990-01-01', 'ACTIVE', 1, NOW())`,
        [patientId, `MRN-TEST-${userId.slice(0, 6)}`],
      );
      await c.query(
        `INSERT INTO "Appointment"
           (id, "patientId", "clinicianId", "scheduledAt", "durationMin", "visitType", status, version, "updatedAt")
         VALUES ($1, $2, $3, NOW(), 30, 'FOLLOW_UP', 'SCHEDULED', 1, NOW())`,
        [appointmentId, patientId, userId],
      );
      const clinical = JSON.stringify({ medications: "seed" });
      await c.query(
        `INSERT INTO "IntakeForm"
           (id, "patientId", "appointmentId", "versionNo", status, "clinicalEnc", "contentHash", "submittedAt")
         VALUES ($1, $2, $3, 1, 'SUBMITTED', $4, $5, NOW())`,
        [
          intakeId,
          patientId,
          appointmentId,
          encrypt(clinical, intakeId),
          createHash("sha256").update(clinical).digest("hex"),
        ],
      );
    });

    await withClient(appUrl, async (c) => {
      const row = await c.query<{ id: string }>(
        `SELECT id FROM "IntakeForm" WHERE status = 'SUBMITTED' ORDER BY "createdAt" DESC LIMIT 1`,
      );
      await expect(
        c.query(`UPDATE "IntakeForm" SET "clinicalEnc" = 'tampered' WHERE id = $1`, [row.rows[0]!.id]),
      ).rejects.toThrow(/immutable|check_violation|clinical content/i);
    });
  });

  it("J16-T4 as sf_app: UPDATE/DELETE clinical_notes → permission denied", async () => {
    await withClient(appUrl, async (c) => {
      await expect(c.query(`UPDATE "ClinicalNote" SET "bodyEnc" = 'x' WHERE true`)).rejects.toThrow(
        /permission denied/i,
      );
      await expect(c.query(`DELETE FROM "ClinicalNote"`)).rejects.toThrow(/permission denied/i);
    });
  });

  it("J16-T5 second active care-team row for the same pair → unique violation", async () => {
    await withClient(migratorUrl, async (c) => {
      const staffId = randomUUID();
      const adminId = randomUUID();
      const patientId = randomUUID();
      await c.query(
        `INSERT INTO "User" (id, email, "passwordHash", role, "displayName") VALUES
           ($1, $2, 'x', 'CLINICIAN', 'CL'),
           ($3, $4, 'x', 'ADMIN', 'AD')`,
        [
          staffId,
          `cl-ct-${staffId.slice(0, 8)}@example.test`,
          adminId,
          `ad-ct-${adminId.slice(0, 8)}@example.test`,
        ],
      );
      await c.query(
        `INSERT INTO "Patient" (id, mrn, "legalName", "dateOfBirth", status, version, "updatedAt")
         VALUES ($1, $2, 'Care Team Patient', '1991-02-02', 'ACTIVE', 1, NOW())`,
        [patientId, `MRN-TEST-${patientId.slice(0, 6)}`],
      );
      await c.query(
        `INSERT INTO "CareTeamMember"
           (id, "patientId", "staffUserId", relation, active, "assignedById")
         VALUES ($1, $2, $3, 'TREATING', true, $4)`,
        [randomUUID(), patientId, staffId, adminId],
      );
      await expect(
        c.query(
          `INSERT INTO "CareTeamMember"
             (id, "patientId", "staffUserId", relation, active, "assignedById")
           VALUES ($1, $2, $3, 'TREATING', true, $4)`,
          [randomUUID(), patientId, staffId, adminId],
        ),
      ).rejects.toThrow(/unique|duplicate/i);
    });
  });

  it(
    "J16-T6 seed refuses in production; emails @example.test; MRNs MRN-TEST- or canary",
    async () => {
      const prod = runSeed({
        ...process.env,
        NODE_ENV: "production",
        SEED_PASSWORD: SEED_PW,
        DATABASE_MIGRATOR_URL: migratorUrl,
      });
      expect(prod.status).not.toBe(0);
      expect(prod.output).toMatch(/production/i);

      const seeded = runSeed({
        ...process.env,
        NODE_ENV: "test",
        SEED_PASSWORD: SEED_PW,
        DATABASE_URL: migratorUrl,
        DATABASE_MIGRATOR_URL: migratorUrl,
      });
      expect(seeded.status).toBe(0);

      await withClient(appUrl, async (c) => {
        const users = await c.query<{ email: string }>(`SELECT email FROM "User"`);
        expect(users.rows.length).toBeGreaterThan(0);
        for (const u of users.rows) {
          expect(u.email.endsWith("@example.test")).toBe(true);
        }
        const mrns = await c.query<{ mrn: string }>(`SELECT mrn FROM "Patient"`);
        expect(mrns.rows.length).toBeGreaterThanOrEqual(3);
        for (const row of mrns.rows) {
          expect(row.mrn).toMatch(/^MRN-(TEST|CANARY)-/);
        }
      });
    },
    90_000,
  );

  it("J16-T7 deleting a patient with documents is blocked by FK RESTRICT", async () => {
    await withClient(migratorUrl, async (c) => {
      const patient = await c.query<{ id: string }>(
        `SELECT id FROM "Patient" WHERE mrn = 'MRN-TEST-000001' LIMIT 1`,
      );
      expect(patient.rows[0]).toBeTruthy();
      await expect(
        c.query(`DELETE FROM "Patient" WHERE id = $1`, [patient.rows[0]!.id]),
      ).rejects.toThrow(/restrict|foreign key|violates/i);
    });
  });
});
