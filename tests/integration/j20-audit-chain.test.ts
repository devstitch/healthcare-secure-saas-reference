import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { GET as verifyGet } from "@/app/api/privacy/audit/verify/route";
import { write } from "@/server/audit/audit";
import { auditList, auditRead, withAuditedPhiRead } from "@/server/audit/phi-read";
import { hashSearchTerm } from "@/server/audit/search-hmac";
import { backfillAuditChain, verifyAuditChain } from "@/server/audit/verify";
import { callRoute } from "../helpers/call-route";
import { applyTestEnv } from "../helpers/test-env";
import { ORIGIN, ensureUser, loginAs } from "../helpers/auth";

applyTestEnv();

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
});

const CANARY = "CANARY-PHI-SSN-999-99-9999";

async function ensurePatient(mrn: string): Promise<string> {
  const existing = await prisma.patient.findUnique({ where: { mrn } });
  if (existing) return existing.id;
  const row = await prisma.patient.create({
    data: {
      mrn,
      legalName: "J20 Test Patient",
      dateOfBirth: new Date("1990-01-01T00:00:00.000Z"),
    },
  });
  return row.id;
}

describe("J20 Audit v2 hash chain", () => {
  let actor: { id: string; role: "CLINICIAN" };
  let privacy: { id: string; email: string; password: string };
  let admin: { id: string; email: string; password: string };
  let clinician: { id: string; email: string; password: string };
  let frontDesk: { id: string; email: string; password: string };
  let patientUser: { id: string; email: string; password: string };
  let patientIds: string[] = [];

  beforeAll(async () => {
    execFileSync(
      process.execPath,
      [require.resolve("prisma/build/index.js"), "migrate", "deploy"],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: process.env.DATABASE_MIGRATOR_URL },
        encoding: "utf8",
      },
    );
    await prisma.$connect();
    await backfillAuditChain(prisma);

    actor = (await ensureUser(prisma, { email: "cl-j20@example.test", role: "CLINICIAN" })).user as {
      id: string;
      role: "CLINICIAN";
    };
    privacy = {
      ...(await ensureUser(prisma, { email: "po-j20@example.test", role: "PRIVACY_OFFICER" })).user,
      password: "CorrectHorseBattery!",
    };
    admin = {
      ...(await ensureUser(prisma, { email: "ad-j20@example.test", role: "ADMIN" })).user,
      password: "CorrectHorseBattery!",
    };
    clinician = {
      ...(await ensureUser(prisma, { email: "cl2-j20@example.test", role: "CLINICIAN" })).user,
      password: "CorrectHorseBattery!",
    };
    frontDesk = {
      ...(await ensureUser(prisma, { email: "fd-j20@example.test", role: "FRONT_DESK" })).user,
      password: "CorrectHorseBattery!",
    };
    patientUser = {
      ...(await ensureUser(prisma, { email: "pt-j20@example.test", role: "PATIENT" })).user,
      password: "CorrectHorseBattery!",
    };

    patientIds = [];
    for (let i = 0; i < 20; i++) {
      patientIds.push(await ensurePatient(`MRN-TEST-J20-${String(i).padStart(3, "0")}`));
    }
  }, 120_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    // Keep chain healthy for tests that assume a valid prefix.
    const v = await verifyAuditChain(prisma);
    if (!v.ok) await backfillAuditChain(prisma);
  });

  it("J20-T1 chain of 100 events verifies", async () => {
    for (let i = 0; i < 100; i++) {
      await prisma.$transaction(async (tx) => {
        await write(tx, {
          actorId: actor.id,
          actorRole: actor.role,
          action: "ACCESS_DENIED",
          resourceType: "probe",
          resourceId: randomUUID(),
          outcome: "DENY",
          requestId: randomUUID(),
          reason: `j20-t1-${i}`,
        });
      });
    }
    const result = await verifyAuditChain(prisma);
    expect(result.ok).toBe(true);
    expect(result.verifiedUpTo).toBeTruthy();
  }, 120_000);

  it("J20-T2 (HC-13) modify one row as DB superuser → verify reports that id", async () => {
    const created = await prisma.$transaction(async (tx) =>
      write(tx, {
        actorId: actor.id,
        actorRole: actor.role,
        action: "ACCESS_DENIED",
        resourceType: "probe",
        resourceId: randomUUID(),
        outcome: "DENY",
        requestId: randomUUID(),
        reason: "j20-t2-target",
      }),
    );

    await prisma.auditEvent.update({
      where: { id: created.id },
      data: { hash: "deadbeef".repeat(8) },
    });

    const result = await verifyAuditChain(prisma);
    expect(result.ok).toBe(false);
    expect(result.brokenId).toBe(created.id);

    await backfillAuditChain(prisma);
  });

  it("J20-T3 concurrent writes (20 parallel) still produce a valid linear chain", async () => {
    await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        prisma.$transaction(async (tx) =>
          write(tx, {
            actorId: actor.id,
            actorRole: actor.role,
            action: "ACCESS_DENIED",
            resourceType: "probe",
            resourceId: randomUUID(),
            outcome: "DENY",
            requestId: randomUUID(),
            reason: `j20-t3-${i}`,
          }),
        ),
      ),
    );
    const result = await verifyAuditChain(prisma);
    expect(result.ok).toBe(true);
  });

  it("J20-T4 audit write failure inside a PHI read → request fails and returns no data", async () => {
    let loadCalled = false;
    await expect(
      withAuditedPhiRead(
        async () => {
          throw new Error("audit_write_failed");
        },
        async () => {
          loadCalled = true;
          return { secret: CANARY };
        },
      ),
    ).rejects.toThrow("audit_write_failed");
    expect(loadCalled).toBe(false);
  });

  it("J20-T5 no audit row contains canary PHI values", async () => {
    const patientId = patientIds[0]!;
    await auditRead(actor, patientId, ["demographics"], {
      requestId: randomUUID(),
    });
    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: actor.id,
        actorRole: actor.role,
        action: "PATIENT_SEARCHED",
        resourceType: "patient",
        outcome: "ALLOW",
        requestId: randomUUID(),
        reason: hashSearchTerm(CANARY),
        fieldNames: ["resultCount:0"],
      });
    });

    const rows = await prisma.auditEvent.findMany();
    for (const row of rows) {
      const blob = JSON.stringify(row);
      expect(blob).not.toContain(CANARY);
      expect(blob).not.toContain("999-99-9999");
    }
  });

  it("J20-T6 search audit stores HMAC, not the term; same term → same HMAC", async () => {
    const term = "Smith";
    const h1 = hashSearchTerm(term);
    const h2 = hashSearchTerm(term);
    expect(h1).toBe(h2);
    expect(h1).not.toContain(term);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);

    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: actor.id,
        actorRole: actor.role,
        action: "PATIENT_SEARCHED",
        resourceType: "patient",
        outcome: "ALLOW",
        requestId: randomUUID(),
        reason: h1,
      });
    });

    const row = await prisma.auditEvent.findFirst({
      where: { action: "PATIENT_SEARCHED", reason: h1 },
      orderBy: { at: "desc" },
    });
    expect(row?.reason).toBe(h1);
    expect(row?.reason).not.toBe(term);
  });

  it("J20-T7 /api/privacy/audit/verify forbidden for every role except PRIVACY_OFFICER", async () => {
    const po = await loginAs(privacy.email, privacy.password);
    const ok = await callRoute(verifyGet, {
      method: "GET",
      headers: { cookie: po.cookie, origin: ORIGIN },
    });
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { ok: boolean; verifiedUpTo: string | null; at: string | null };
    expect(body).toHaveProperty("ok");
    expect(body).toHaveProperty("verifiedUpTo");
    expect(body).toHaveProperty("at");

    for (const u of [admin, clinician, frontDesk, patientUser]) {
      const session = await loginAs(u.email, u.password);
      const res = await callRoute(verifyGet, {
        method: "GET",
        headers: { cookie: session.cookie, origin: ORIGIN },
      });
      expect(res.status).toBe(403);
    }
  });

  it("J20-T8 auditList with 20 patients writes 20 PHI_LISTED rows in one transaction and chain verifies", async () => {
    const before = await prisma.auditEvent.count({ where: { action: "PHI_LISTED" } });
    await auditList(actor, patientIds, ["appointments"], { requestId: randomUUID() });
    const after = await prisma.auditEvent.count({ where: { action: "PHI_LISTED" } });
    expect(after - before).toBe(20);

    const listed = await prisma.auditEvent.findMany({
      where: { action: "PHI_LISTED", patientId: { in: patientIds } },
      orderBy: { at: "desc" },
      take: 20,
    });
    expect(new Set(listed.map((r) => r.patientId)).size).toBe(20);

    const result = await verifyAuditChain(prisma);
    expect(result.ok).toBe(true);
  });
});
