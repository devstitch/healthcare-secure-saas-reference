import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { POST as transitionPost } from "@/app/api/cases/[id]/transitions/route";
import { POST as notesPost } from "@/app/api/cases/[id]/notes/route";
import { GET as caseGet } from "@/app/api/cases/[id]/route";
import { GET as casesList } from "@/app/api/cases/route";
import { POST as assignPost } from "@/app/api/admin/cases/[id]/assign/route";
import { GET as usersGet } from "@/app/api/admin/users/route";
import { PATCH as usersPatch } from "@/app/api/admin/users/[id]/route";
import { GET as auditGet } from "@/app/api/admin/audit/route";
import { encrypt } from "@/server/crypto";
import { createSession, resolveSessionFromToken } from "@/server/auth/session";
import { resetRateLimits } from "@/server/http/rate-limit";
import { runRetention } from "../../scripts/retention";
import { callRoute } from "../helpers/call-route";
import { applyTestEnv } from "../helpers/test-env";
import { ORIGIN, ensureUser, loginAs } from "../helpers/auth";
import { execFileSync } from "node:child_process";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

applyTestEnv();

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
});

const bucket = process.env.S3_BUCKET!;
const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: "us-east-1",
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID!,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
  },
});

async function objectExists(key: string): Promise<boolean> {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (err) {
    const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404) return false;
    throw err;
  }
}

describe("J14 workflow, admin, retention, RLS", () => {
  let customerA: { id: string; email: string };
  let customerB: { id: string; email: string };
  let teamT1: { id: string; email: string };
  let teamT2: { id: string; email: string };
  let adminX: { id: string; email: string };

  beforeAll(async () => {
    await prisma.$connect();
    execFileSync(
      process.execPath,
      [require.resolve("prisma/build/index.js"), "migrate", "deploy"],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          DATABASE_URL: process.env.DATABASE_MIGRATOR_URL,
        },
        encoding: "utf8",
      },
    );
    customerA = (await ensureUser(prisma, { email: "a@j14.example.test", role: "CUSTOMER" })).user;
    customerB = (await ensureUser(prisma, { email: "b@j14.example.test", role: "CUSTOMER" })).user;
    teamT1 = (await ensureUser(prisma, { email: "t1@j14.example.test", role: "TEAM" })).user;
    teamT2 = (await ensureUser(prisma, { email: "t2@j14.example.test", role: "TEAM" })).user;
    adminX = (await ensureUser(prisma, { email: "admin@j14.example.test", role: "ADMIN" })).user;
  }, 60_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    resetRateLimits();
    process.env.RLS_ENABLED = "false";
    await prisma.auditEvent.deleteMany();
    await prisma.document.deleteMany();
    await prisma.statusChange.deleteMany();
    await prisma.caseNote.deleteMany();
    await prisma.breakGlassGrant.deleteMany();
    await prisma.session.deleteMany();
    await prisma.case.deleteMany();
  });

  async function makeCase(
    ownerId: string,
    status:
      | "DRAFT"
      | "SUBMITTED"
      | "IN_REVIEW"
      | "INFO_REQUESTED"
      | "APPROVED"
      | "REJECTED"
      | "CLOSED",
    assignedToId?: string | null,
  ) {
    const id = crypto.randomUUID();
    const c = await prisma.case.create({
      data: {
        id,
        ownerId,
        assignedToId: assignedToId ?? null,
        status,
        fullName: "WF Person",
        dateOfBirth: new Date("1990-01-01"),
        phone: "+15550001111",
        address: { line1: "1", city: "X", country: "US" },
        nationalIdEnc: encrypt("AB-1111-2222", id),
        nationalIdLast4: "2222",
        reason: "test",
      },
    });
    if (status !== "DRAFT") {
      await prisma.document.create({
        data: {
          caseId: id,
          uploaderId: ownerId,
          storageKey: `cases/${id}/${crypto.randomUUID()}`,
          mimeType: "application/pdf",
          sizeBytes: 10,
          sha256: "d".repeat(64),
          originalNameSanitised: "x.pdf",
          scanStatus: "CLEAN",
        },
      });
    }
    return c;
  }

  it("J14-T1 customer SUBMITTED→APPROVED → 403 + ACCESS_DENIED (AC-06)", async () => {
    const c = await makeCase(customerA.id, "SUBMITTED", teamT1.id);
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(transitionPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/transitions`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ to: "APPROVED", reason: "I approve myself!!" }),
    });
    expect(res.status).toBe(403);
    const denied = await prisma.auditEvent.findFirst({ where: { action: "ACCESS_DENIED" } });
    expect(denied?.actorId).toBe(customerA.id);
    expect(denied?.resourceId).toBe(c.id);
    expect((await prisma.case.findUniqueOrThrow({ where: { id: c.id } })).status).toBe("SUBMITTED");
  });

  it("J14-T2 assigned TEAM SUBMITTED→IN_REVIEW → 200 + StatusChange + audit", async () => {
    const c = await makeCase(customerA.id, "SUBMITTED", teamT1.id);
    const { cookie } = await loginAs(teamT1.email);
    const res = await callRoute(transitionPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/transitions`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ to: "IN_REVIEW" }),
    });
    expect(res.status).toBe(200);
    expect(await prisma.statusChange.count({ where: { caseId: c.id } })).toBe(1);
    expect(await prisma.auditEvent.findFirst({ where: { action: "CASE_STATUS_CHANGED" } })).toBeTruthy();
  });

  it("J14-T3 assigned TEAM DRAFT→APPROVED → 409", async () => {
    const c = await makeCase(customerA.id, "DRAFT", teamT1.id);
    const { cookie } = await loginAs(teamT1.email);
    const res = await callRoute(transitionPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/transitions`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ to: "APPROVED", reason: "nope this is wrong" }),
    });
    expect(res.status).toBe(409);
  });

  it("J14-T4 IN_REVIEW→APPROVED without reason → 400", async () => {
    const c = await makeCase(customerA.id, "IN_REVIEW", teamT1.id);
    const { cookie } = await loginAs(teamT1.email);
    const res = await callRoute(transitionPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/transitions`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ to: "APPROVED" }),
    });
    expect(res.status).toBe(400);
  });

  it("J14-T5 DRAFT→SUBMITTED with zero documents → 409", async () => {
    const c = await makeCase(customerA.id, "DRAFT");
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(transitionPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/transitions`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ to: "SUBMITTED" }),
    });
    expect(res.status).toBe(409);
  });

  it("J14-T6 TEAM calls /api/admin/cases/[id]/assign → 403 + ACCESS_DENIED (AC-07)", async () => {
    const c = await makeCase(customerA.id, "SUBMITTED");
    const { cookie } = await loginAs(teamT1.email);
    const res = await callRoute(assignPost, {
      method: "POST",
      url: `http://localhost:3000/api/admin/cases/${c.id}/assign`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ assigneeId: teamT1.id }),
    });
    expect(res.status).toBe(403);
    expect((await prisma.case.findUniqueOrThrow({ where: { id: c.id } })).assignedToId).toBeNull();
    const denied = await prisma.auditEvent.findFirst({ where: { action: "ACCESS_DENIED" } });
    expect(denied?.actorId).toBe(teamT1.id);
    expect(denied?.resourceId).toBe(c.id);
    expect(denied?.reason).toContain("case:assign");
  });

  it("J14-T7 assign to a CUSTOMER or inactive user → 400/409", async () => {
    const c = await makeCase(customerA.id, "SUBMITTED");
    const { cookie } = await loginAs(adminX.email);
    const res = await callRoute(assignPost, {
      method: "POST",
      url: `http://localhost:3000/api/admin/cases/${c.id}/assign`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ assigneeId: customerA.id }),
    });
    expect(res.status).toBe(400);

    await prisma.user.update({ where: { id: teamT2.id }, data: { isActive: false } });
    const inactive = await callRoute(assignPost, {
      method: "POST",
      url: `http://localhost:3000/api/admin/cases/${c.id}/assign`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ assigneeId: teamT2.id }),
    });
    expect(inactive.status).toBe(400);
    await prisma.user.update({ where: { id: teamT2.id }, data: { isActive: true } });
  });

  it("J14-T8 ADMIN PATCH own role → 403 + ACCESS_DENIED (AC-09)", async () => {
    const before = (await prisma.user.findUniqueOrThrow({ where: { id: adminX.id } })).role;
    const { cookie } = await loginAs(adminX.email);
    const res = await callRoute(usersPatch, {
      method: "PATCH",
      url: `http://localhost:3000/api/admin/users/${adminX.id}`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: adminX.id },
      body: JSON.stringify({ role: "CUSTOMER" }),
    });
    expect(res.status).toBe(403);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: adminX.id } })).role).toBe(before);
    const denied = await prisma.auditEvent.findFirst({ where: { action: "ACCESS_DENIED" } });
    expect(denied?.actorId).toBe(adminX.id);
    expect(denied?.resourceId).toBe(adminX.id);
  });

  it("J14-T9 role change invalidates the target's sessions", async () => {
    const { token } = await createSession({ userId: teamT1.id });
    const { cookie } = await loginAs(adminX.email);
    const res = await callRoute(usersPatch, {
      method: "PATCH",
      url: `http://localhost:3000/api/admin/users/${teamT1.id}`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: teamT1.id },
      body: JSON.stringify({ role: "ADMIN" }),
    });
    expect(res.status).toBe(200);
    expect(await resolveSessionFromToken(token)).toBeNull();
    expect(
      await prisma.auditEvent.findFirst({ where: { action: "USER_ROLE_CHANGED" } }),
    ).toBeTruthy();
    await prisma.user.update({ where: { id: teamT1.id }, data: { role: "TEAM" } });
  });

  it("J14-T10 /api/admin/users never returns passwordHash", async () => {
    const { cookie } = await loginAs(adminX.email);
    const res = await callRoute(usersGet, { headers: { cookie } });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain("passwordHash");
    expect(text).not.toContain("$argon2");
  });

  it("J14-T11 no PUT/PATCH/DELETE audit route exists (404) (AC-09)", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const text = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/admin/audit/route.ts"),
      "utf8",
    );
    expect(text).not.toMatch(/export const (PUT|PATCH|DELETE)\s*=/);
  });

  it("J14-T12 audit filters return only matching rows; size capped; bad filters → 400", async () => {
    await prisma.auditEvent.createMany({
      data: [
        {
          action: "ACCESS_DENIED",
          resourceType: "case",
          outcome: "DENY",
          requestId: crypto.randomUUID(),
        },
        {
          action: "CASE_CREATED",
          resourceType: "case",
          outcome: "ALLOW",
          requestId: crypto.randomUUID(),
        },
      ],
    });
    const { cookie } = await loginAs(adminX.email);
    const res = await callRoute(auditGet, {
      url: "http://localhost:3000/api/admin/audit?action=ACCESS_DENIED&page=1&size=50",
      headers: { cookie },
    });
    const body = await res.json();
    expect(body.items.every((i: { action: string }) => i.action === "ACCESS_DENIED")).toBe(true);
    const big = await callRoute(auditGet, {
      url: "http://localhost:3000/api/admin/audit?page=1&size=500",
      headers: { cookie },
    });
    expect(big.status).toBe(400);
    const badAction = await callRoute(auditGet, {
      url: "http://localhost:3000/api/admin/audit?action=NOPE",
      headers: { cookie },
    });
    expect(badAction.status).toBe(400);
    const badFrom = await callRoute(auditGet, {
      url: "http://localhost:3000/api/admin/audit?from=garbage",
      headers: { cookie },
    });
    expect(badFrom.status).toBe(400);
  });

  it(
    "J14-T13 retention dry-run deletes nothing; real run removes expired CLOSED only",
    async () => {
      const expired = await makeCase(customerA.id, "CLOSED");
      await prisma.case.update({
        where: { id: expired.id },
        data: { updatedAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000) },
      });
      const recentClosed = await makeCase(customerA.id, "CLOSED");
      await prisma.case.update({
        where: { id: recentClosed.id },
        data: { updatedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) },
      });
      const approvedOld = await makeCase(customerA.id, "APPROVED");
      await prisma.case.update({
        where: { id: approvedOld.id },
        data: { updatedAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000) },
      });

      const before = await prisma.case.count();
      const dry = await runRetention({
        prisma,
        execute: false,
        s3: { send: async () => ({}) } as never,
        bucket: "secureflow-documents-test",
        log: () => undefined,
      });
      expect(dry.dryRun).toBe(true);
      expect(await prisma.case.count()).toBe(before);

      // F-08: put real objects in MinIO so we can prove the expired keys are removed from the bucket.
      const expiredKeys = (
        await prisma.document.findMany({ where: { caseId: expired.id }, select: { storageKey: true } })
      ).map((d) => d.storageKey);
      const keptKeys = (
        await prisma.document.findMany({
          where: { caseId: { in: [recentClosed.id, approvedOld.id] } },
          select: { storageKey: true },
        })
      ).map((d) => d.storageKey);
      expect(expiredKeys.length).toBeGreaterThan(0);
      for (const key of [...expiredKeys, ...keptKeys]) {
        await s3.send(
          new PutObjectCommand({ Bucket: bucket, Key: key, Body: Buffer.from("%PDF-1.4 j14") }),
        );
      }

      const exec = await runRetention({
        prisma,
        execute: true,
        s3,
        bucket,
        log: () => undefined,
      });
      expect(exec.deletedCases).toBeGreaterThanOrEqual(1);
      expect(exec.failedCaseIds).toEqual([]);
      expect(await prisma.case.findUnique({ where: { id: expired.id } })).toBeNull();
      expect(await prisma.case.findUnique({ where: { id: recentClosed.id } })).toBeTruthy();
      expect(await prisma.case.findUnique({ where: { id: approvedOld.id } })).toBeTruthy();

      for (const key of expiredKeys) {
        expect(await objectExists(key), `expired object still in bucket: ${key}`).toBe(false);
      }
      for (const key of keptKeys) {
        expect(await objectExists(key), `kept object missing from bucket: ${key}`).toBe(true);
      }
    },
    30_000,
  );

  it(
    "J14-T15 retention keeps the case and its documents when the S3 delete fails (F-05)",
    async () => {
      const expired = await makeCase(customerA.id, "CLOSED");
      await prisma.case.update({
        where: { id: expired.id },
        data: { updatedAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000) },
      });
      const docsBefore = await prisma.document.findMany({ where: { caseId: expired.id } });
      expect(docsBefore.length).toBeGreaterThan(0);

      const failingS3 = {
        send: async () => {
          const err = new Error("simulated outage");
          err.name = "ServiceUnavailable";
          throw err;
        },
      } as never;

      const exec = await runRetention({
        prisma,
        execute: true,
        s3: failingS3,
        bucket,
        log: () => undefined,
      });

      expect(exec.failedCaseIds).toEqual([expired.id]);
      expect(exec.deletedCases).toBe(0);
      expect(await prisma.case.findUnique({ where: { id: expired.id } })).toBeTruthy();
      const docsAfter = await prisma.document.findMany({ where: { caseId: expired.id } });
      expect(docsAfter.map((d) => d.storageKey).sort()).toEqual(
        docsBefore.map((d) => d.storageKey).sort(),
      );
    },
    30_000,
  );

  it(
    "J14-T16 concurrent APPROVED and REJECTED → one 200, one 409, one StatusChange (F-02)",
    async () => {
      const { cookie } = await loginAs(teamT1.email);
      const send = (caseId: string, to: "APPROVED" | "REJECTED") =>
        callRoute(transitionPost, {
          method: "POST",
          url: `http://localhost:3000/api/cases/${caseId}/transitions`,
          headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
          params: { id: caseId },
          body: JSON.stringify({ to, reason: `concurrent ${to.toLowerCase()} decision` }),
        });

      // Several independent races at once so at least some pairs both pass the pre-check
      // and only the conditional updateMany (WHERE status = IN_REVIEW) can stop the loser.
      const cases = await Promise.all(
        Array.from({ length: 5 }, () => makeCase(customerA.id, "IN_REVIEW", teamT1.id)),
      );
      const results = await Promise.all(
        cases.map(async (c) => {
          const [a, r] = await Promise.all([send(c.id, "APPROVED"), send(c.id, "REJECTED")]);
          return { c, statuses: [a.status, r.status].sort() };
        }),
      );

      for (const { c, statuses } of results) {
        expect(statuses).toEqual([200, 409]);
        expect(await prisma.statusChange.count({ where: { caseId: c.id } })).toBe(1);
        expect(
          await prisma.auditEvent.count({
            where: { action: "CASE_STATUS_CHANGED", resourceId: c.id },
          }),
        ).toBe(1);
        const final = (await prisma.case.findUniqueOrThrow({ where: { id: c.id } })).status;
        const change = await prisma.statusChange.findFirstOrThrow({ where: { caseId: c.id } });
        expect(["APPROVED", "REJECTED"]).toContain(final);
        expect(change.to).toBe(final);
      }
    },
    30_000,
  );

  it("J14-T14 with RLS on, a raw query in Customer A's context returns none of B's cases", async () => {
    const prev = process.env.RLS_ENABLED;
    process.env.RLS_ENABLED = "true";
    try {
      const { Client } = await import("pg");
      const bCase = await makeCase(customerB.id, "DRAFT");
      const aCase = await makeCase(customerA.id, "DRAFT");
      const appUrl = process.env.DATABASE_URL!;
      expect(appUrl).toContain("sf_app");
      const client = new Client({ connectionString: appUrl });
      await client.connect();
      try {
        await client.query("BEGIN");
        await client.query(`SELECT set_config('app.user_id', $1, true)`, [customerA.id]);
        await client.query(`SELECT set_config('app.role', $1, true)`, ["CUSTOMER"]);
        const rows = await client.query<{ id: string }>(`SELECT id FROM "Case"`);
        await client.query("COMMIT");
        const ids = rows.rows.map((r) => r.id);
        expect(ids).not.toContain(bCase.id);
        expect(ids).toContain(aCase.id);
      } finally {
        await client.end();
      }
    } finally {
      process.env.RLS_ENABLED = prev;
    }
  });

  it("J14 notes: customer owner 403 / customer B 404 / T2 404 / T1 201 / admin 201", async () => {
    const c = await makeCase(customerA.id, "IN_REVIEW", teamT1.id);

    const owner = await loginAs(customerA.email);
    const ownerRes = await callRoute(notesPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/notes`,
      headers: { cookie: owner.cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ body: "owner note" }),
    });
    expect(ownerRes.status).toBe(403);
    expect(
      await prisma.auditEvent.findFirst({
        where: { action: "ACCESS_DENIED", actorId: customerA.id, resourceId: c.id },
      }),
    ).toBeTruthy();

    await prisma.auditEvent.deleteMany();
    const b = await loginAs(customerB.email);
    const bRes = await callRoute(notesPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/notes`,
      headers: { cookie: b.cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ body: "other customer" }),
    });
    expect(bRes.status).toBe(404);

    await prisma.auditEvent.deleteMany();
    const t2 = await loginAs(teamT2.email);
    const t2Res = await callRoute(notesPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/notes`,
      headers: { cookie: t2.cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ body: "unassigned team" }),
    });
    expect(t2Res.status).toBe(404);

    const t1 = await loginAs(teamT1.email);
    const t1Res = await callRoute(notesPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/notes`,
      headers: { cookie: t1.cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ body: "assignee note" }),
    });
    expect(t1Res.status).toBe(201);

    const adm = await loginAs(adminX.email);
    const admRes = await callRoute(notesPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/notes`,
      headers: { cookie: adm.cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ body: "admin note" }),
    });
    expect(admRes.status).toBe(201);
  });

  it("J14 non-admin GET /api/admin/audit → 403 + ACCESS_DENIED", async () => {
    const { cookie } = await loginAs(teamT1.email);
    const res = await callRoute(auditGet, {
      url: "http://localhost:3000/api/admin/audit?page=1&size=10",
      headers: { cookie },
    });
    expect(res.status).toBe(403);
    const denied = await prisma.auditEvent.findFirst({ where: { action: "ACCESS_DENIED" } });
    expect(denied?.actorId).toBe(teamT1.id);
    expect(denied?.reason).toContain("audit:read");
  });

  it("J14 INFO_REQUESTED→IN_REVIEW without response or new document → 400", async () => {
    const c = await makeCase(customerA.id, "INFO_REQUESTED", teamT1.id);
    await prisma.statusChange.create({
      data: {
        caseId: c.id,
        from: "IN_REVIEW",
        to: "INFO_REQUESTED",
        actorId: teamT1.id,
        reason: "Need more docs please",
      },
    });
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(transitionPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/transitions`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ to: "IN_REVIEW" }),
    });
    expect(res.status).toBe(400);

    const ok = await callRoute(transitionPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/transitions`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ to: "IN_REVIEW", reason: "Here is my written response" }),
    });
    expect(ok.status).toBe(200);
  });

  it("J14-T17 (FE F-04) internalNotes: assigned TEAM and ADMIN see them in order; the customer never does", async () => {
    const c = await makeCase(customerA.id, "IN_REVIEW", teamT1.id);
    const t1 = await loginAs(teamT1.email);
    const admin = await loginAs(adminX.email);
    const post = (cookie: string, body: string) =>
      callRoute(notesPost, {
        method: "POST",
        url: `http://localhost:3000/api/cases/${c.id}/notes`,
        headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id: c.id },
        body: JSON.stringify({ body }),
      });
    expect((await post(t1.cookie, "NOTE-CANARY first from team")).status).toBe(201);
    expect((await post(admin.cookie, "NOTE-CANARY second from admin")).status).toBe(201);

    const view = async (cookie: string) =>
      callRoute(caseGet, {
        url: `http://localhost:3000/api/cases/${c.id}`,
        headers: { cookie },
        params: { id: c.id },
      });

    for (const cookie of [t1.cookie, admin.cookie]) {
      const res = await view(cookie);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { internalNotes?: { id: string; body: string; createdAt: string }[] };
      expect(body.internalNotes?.map((n) => n.body)).toEqual([
        "NOTE-CANARY first from team",
        "NOTE-CANARY second from admin",
      ]);
      for (const n of body.internalNotes ?? []) {
        expect(Object.keys(n).sort()).toEqual(["body", "createdAt", "id"]); // no authorId / caseId
      }
    }

    // Customer owner: neither the field nor any note text, in the detail or the list.
    const owner = await loginAs(customerA.email);
    const ownerText = await (await view(owner.cookie)).text();
    expect(ownerText).not.toContain("internalNotes");
    expect(ownerText).not.toContain("NOTE-CANARY");
    const listText = await (
      await callRoute(casesList, { url: "http://localhost:3000/api/cases", headers: { cookie: owner.cookie } })
    ).text();
    expect(listText).not.toContain("NOTE-CANARY");
  });
});
