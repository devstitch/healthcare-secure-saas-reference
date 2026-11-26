import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyTestEnv } from "../helpers/test-env";
import { decrypt } from "@/server/crypto";

/** Same invocation as package.json "prisma.seed" (react-server makes `server-only` a no-op). */
const SEED_ARGS = ["--conditions=react-server", "--import", "tsx", "prisma/seed.ts"];
const SEED_PW = process.env.SEED_PASSWORD ?? "Seed-local-test-12!";

/** Runs the seed and returns { status, output } instead of throwing. */
function runSeed(env: NodeJS.ProcessEnv): { status: number; output: string } {
  try {
    const output = execFileSync(process.execPath, SEED_ARGS, { cwd: process.cwd(), env, encoding: "utf8" });
    return { status: 0, output };
  } catch (error) {
    const e = error as { status?: number; stdout?: string; stderr?: string };
    return { status: e.status ?? 1, output: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

applyTestEnv();

const appUrl = process.env.DATABASE_URL!;
const migratorUrl = process.env.DATABASE_MIGRATOR_URL!;

async function withClient<T>(url: string, fn: (c: Client) => Promise<T>): Promise<T> {
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

describe("J4 data layer", () => {
  beforeAll(async () => {
    // Ensure migrations are applied (idempotent).
    execFileSync(
      process.execPath,
      [require.resolve("prisma/build/index.js"), "migrate", "deploy"],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: migratorUrl },
        encoding: "utf8",
      },
    );
  }, 60_000);

  afterAll(async () => {
    // no-op
  });

  it("J4-T1 migrations apply cleanly on an empty database", async () => {
    await withClient(migratorUrl, async (c) => {
      const tables = await c.query<{ tablename: string }>(
        `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('User','Case','AuditEvent')`,
      );
      expect(tables.rows.map((r) => r.tablename).sort()).toEqual([
        "AuditEvent",
        "Case",
        "User",
      ]);
    });
  });

  it("J4-T2 as sf_app: INSERT into audit_events succeeds", async () => {
    await withClient(appUrl, async (c) => {
      await c.query(
        `INSERT INTO "AuditEvent" (id, action, "resourceType", outcome, "requestId")
         VALUES ($1, 'ACCESS_DENIED', 'case', 'DENY', $2)`,
        [crypto.randomUUID(), crypto.randomUUID()],
      );
    });
  });

  it("J4-T3 as sf_app: UPDATE audit_events → permission denied", async () => {
    await withClient(appUrl, async (c) => {
      await expect(
        c.query(`UPDATE "AuditEvent" SET reason = 'x' WHERE true`),
      ).rejects.toThrow(/permission denied/i);
    });
  });

  it("J4-T4 as sf_app: DELETE FROM audit_events → permission denied", async () => {
    await withClient(appUrl, async (c) => {
      await expect(c.query(`DELETE FROM "AuditEvent"`)).rejects.toThrow(/permission denied/i);
    });
  });

  it("J4-T5 as sf_app: TRUNCATE or DROP TABLE cases → permission denied", async () => {
    await withClient(appUrl, async (c) => {
      await expect(c.query(`TRUNCATE "Case"`)).rejects.toThrow(/permission denied/i);
      await expect(c.query(`DROP TABLE "Case"`)).rejects.toThrow(/must be owner|permission denied/i);
    });
  });

  it("J4-T6 seed refuses to run when NODE_ENV=production", () => {
    let failed = false;
    let output = "";
    try {
      execFileSync(process.execPath, SEED_ARGS, {
        cwd: process.cwd(),
        env: { ...process.env, NODE_ENV: "production", DATABASE_URL: migratorUrl },
        encoding: "utf8",
      });
    } catch (error) {
      failed = true;
      const err = error as { stdout?: string; stderr?: string };
      output = `${err.stdout ?? ""}${err.stderr ?? ""}`;
    }
    expect(failed).toBe(true);
    expect(output).toMatch(/refuses to run|production/i);
  });

  it(
    "J4-T7 seeded emails end with @example.test and identifiers are synthetic (MRN-TEST-)",
    async () => {
      const output = execFileSync(process.execPath, SEED_ARGS, {
        cwd: process.cwd(),
        env: {
          ...process.env,
          NODE_ENV: "test",
          DATABASE_URL: migratorUrl,
          DATABASE_MIGRATOR_URL: migratorUrl,
          // F-07: seed refuses to run without an explicit SEED_PASSWORD.
          SEED_PASSWORD: process.env.SEED_PASSWORD ?? "Seed-local-test-12!",
        },
        encoding: "utf8",
      });

      expect(output).toMatch(/MRN-TEST-\d{6}/);

      await withClient(appUrl, async (c) => {
        const users = await c.query<{ email: string }>(`SELECT email FROM "User"`);
        expect(users.rows.length).toBeGreaterThan(0);
        for (const u of users.rows) {
          expect(u.email.endsWith("@example.test")).toBe(true);
        }
      });
    },
    60_000,
  );

  it("J4-T8 (FE F-24, FH-24) seeded PHI is real AES-256-GCM ciphertext (AAD = row id); no Week 1 cases are seeded", async () => {
    await withClient(migratorUrl, async (c) => {
      expect((await c.query(`SELECT count(*)::int AS n FROM "Case"`)).rows[0].n).toBe(0);

      const patients = await c.query<{ id: string; insuranceMemberIdEnc: string | null; insuranceMemberIdLast4: string | null }>(
        `SELECT id, "insuranceMemberIdEnc", "insuranceMemberIdLast4" FROM "Patient" WHERE "insuranceMemberIdEnc" IS NOT NULL`,
      );
      expect(patients.rows.length).toBeGreaterThan(0);
      for (const r of patients.rows) {
        expect(r.insuranceMemberIdEnc).toMatch(/^v\d+:/);
        expect(decrypt(r.insuranceMemberIdEnc!, r.id).slice(-4)).toBe(r.insuranceMemberIdLast4);
      }

      const intakes = await c.query<{ id: string; clinicalEnc: string }>(`SELECT id, "clinicalEnc" FROM "IntakeForm"`);
      expect(intakes.rows.length).toBeGreaterThan(0);
      for (const r of intakes.rows) {
        expect(r.clinicalEnc).toMatch(/^v\d+:/);
        expect(() => JSON.parse(decrypt(r.clinicalEnc, r.id))).not.toThrow();
      }
    });
  });

  it("J4-T9 (FE F-23) seed without SEED_PASSWORD refuses BEFORE touching the database", async () => {
    const before = await withClient(migratorUrl, (c) => c.query(`SELECT count(*)::int AS n FROM "User"`));
    const audit = await withClient(migratorUrl, async (c) => {
      await c.query(
        `INSERT INTO "AuditEvent" (id, action, "resourceType", outcome, "requestId") VALUES ($1, 'AUTH_LOGOUT', 'user', 'ALLOW', 'j4-t9')`,
        [crypto.randomUUID()],
      );
      return (await c.query(`SELECT count(*)::int AS n FROM "AuditEvent"`)).rows[0].n as number;
    });
    const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: "test", DATABASE_MIGRATOR_URL: migratorUrl };
    delete env.SEED_PASSWORD;
    const res = runSeed(env);
    expect(res.status).not.toBe(0);
    expect(res.output).toMatch(/SEED_PASSWORD must be set/);
    await withClient(migratorUrl, async (c) => {
      expect((await c.query(`SELECT count(*)::int AS n FROM "User"`)).rows[0].n).toBe(before.rows[0].n);
      expect((await c.query(`SELECT count(*)::int AS n FROM "AuditEvent"`)).rows[0].n).toBe(audit);
    });
  });

  it("J4-T10 (FE F-23) seed refuses a database whose name does not end in _dev/_test, and NODE_ENV other than development/test", () => {
    const prodLike = migratorUrl.replace(/\/[^/?]+(\?|$)/, "/secureflow$1");
    const wrongDb = runSeed({ ...process.env, NODE_ENV: "test", SEED_PASSWORD: SEED_PW, DATABASE_MIGRATOR_URL: prodLike });
    expect(wrongDb.status).not.toBe(0);
    expect(wrongDb.output).toMatch(/must end in "_dev" or "_test"/);

    // NODE_ENV is typed as development|production|test; "staging" is the point of this check.
    const stagingEnv = { ...process.env, NODE_ENV: "staging", SEED_PASSWORD: SEED_PW, DATABASE_MIGRATOR_URL: migratorUrl };
    const staging = runSeed(stagingEnv as unknown as NodeJS.ProcessEnv);
    expect(staging.status).not.toBe(0);
    expect(staging.output).toMatch(/NODE_ENV must be "development" or "test"/);
  });

  it("J4-T11 (FE F-23) in development the seed never deletes existing data or audit history", async () => {
    const counts = async () =>
      withClient(migratorUrl, async (c) => ({
        users: (await c.query(`SELECT count(*)::int AS n FROM "User"`)).rows[0].n as number,
        audit: (await c.query(`SELECT count(*)::int AS n FROM "AuditEvent"`)).rows[0].n as number,
      }));
    const before = await counts();
    expect(before.users).toBeGreaterThan(0);
    // The test database name ends in _test, which the development guard also accepts.
    const res = runSeed({ ...process.env, NODE_ENV: "development", SEED_PASSWORD: SEED_PW, DATABASE_MIGRATOR_URL: migratorUrl });
    expect(res.status).not.toBe(0);
    expect(res.output).toMatch(/already has users/);
    expect(await counts()).toEqual(before);
  });
});
