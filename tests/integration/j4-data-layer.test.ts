import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyTestEnv } from "../helpers/test-env";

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
      execFileSync(process.execPath, ["--import", "tsx", "prisma/seed.ts"], {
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
    "J4-T7 seeded emails end with @example.test and IDs start with TEST-",
    async () => {
      const output = execFileSync(process.execPath, ["--import", "tsx", "prisma/seed.ts"], {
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

      expect(output).toMatch(/TEST-\d{4}-\d{4}/);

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
});
