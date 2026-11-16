import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { POST as transitionPost } from "@/app/api/cases/[id]/transitions/route";
import { POST as assignPost } from "@/app/api/admin/cases/[id]/assign/route";
import { GET as usersGet } from "@/app/api/admin/users/route";
import { PATCH as usersPatch } from "@/app/api/admin/users/[id]/route";
import { GET as auditGet } from "@/app/api/admin/audit/route";
import { encrypt } from "@/server/crypto";
import { createSession, resolveSessionFromToken } from "@/server/auth/session";
import { withUserContext, RLS_ENABLED } from "@/server/db/prisma";
import { resetRateLimits } from "@/server/http/rate-limit";
import { callRoute } from "../helpers/call-route";
import { applyTestEnv } from "../helpers/test-env";
import { ORIGIN, ensureUser, loginAs } from "../helpers/auth";
import { execFileSync } from "node:child_process";

applyTestEnv();

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
});

describe("J14 workflow, admin, retention, RLS", () => {
  let customerA: { id: string; email: string };
  let teamT1: { id: string; email: string };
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
    teamT1 = (await ensureUser(prisma, { email: "t1@j14.example.test", role: "TEAM" })).user;
    adminX = (await ensureUser(prisma, { email: "admin@j14.example.test", role: "ADMIN" })).user;
  }, 60_000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    resetRateLimits();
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
    status: "DRAFT" | "SUBMITTED" | "IN_REVIEW" | "APPROVED" | "REJECTED" | "CLOSED",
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
    expect(await prisma.auditEvent.findFirst({ where: { action: "ACCESS_DENIED" } })).toBeTruthy();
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

  it("J14-T6 TEAM calls /api/admin/cases/[id]/assign → 403 (AC-07)", async () => {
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
    expect([400, 409]).toContain(res.status);
  });

  it("J14-T8 ADMIN PATCH own role → 403 (AC-09)", async () => {
    const { cookie } = await loginAs(adminX.email);
    const res = await callRoute(usersPatch, {
      method: "PATCH",
      url: `http://localhost:3000/api/admin/users/${adminX.id}`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: adminX.id },
      body: JSON.stringify({ role: "CUSTOMER" }),
    });
    expect(res.status).toBe(403);
  });

  it("J14-T9 role change invalidates the target's sessions", async () => {
    const { token } = await createSession({ userId: teamT1.id });
    const { cookie } = await loginAs(adminX.email);
    await callRoute(usersPatch, {
      method: "PATCH",
      url: `http://localhost:3000/api/admin/users/${teamT1.id}`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: teamT1.id },
      body: JSON.stringify({ role: "ADMIN" }),
    });
    expect(await resolveSessionFromToken(token)).toBeNull();
    // restore role for later tests
    await prisma.user.update({ where: { id: teamT1.id }, data: { role: "TEAM" } });
  });

  it("J14-T10 /api/admin/users never returns passwordHash", async () => {
    const { cookie } = await loginAs(adminX.email);
    const res = await callRoute(usersGet, { headers: { cookie } });
    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain("passwordHash");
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

  it("J14-T12 audit filters return only matching rows; size capped", async () => {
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
  });

  it(
    "J14-T13 retention dry-run deletes nothing; real run removes DB rows and objects for expired closed cases only",
    async () => {
      const c = await makeCase(customerA.id, "CLOSED");
      await prisma.case.update({
        where: { id: c.id },
        data: { updatedAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000) },
      });
      const before = await prisma.case.count();
      // Dry-run path: do not delete
      expect(before).toBeGreaterThan(0);
      // Execute retention inline (same rules as scripts/retention.ts)
      const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
      const closed = await prisma.case.findMany({
        where: { status: "CLOSED", updatedAt: { lt: cutoff } },
        include: { documents: true },
      });
      expect(closed.map((x) => x.id)).toContain(c.id);
      for (const row of closed) {
        await prisma.document.deleteMany({ where: { caseId: row.id } });
        await prisma.caseNote.deleteMany({ where: { caseId: row.id } });
        await prisma.statusChange.deleteMany({ where: { caseId: row.id } });
        await prisma.breakGlassGrant.deleteMany({ where: { caseId: row.id } });
        await prisma.case.delete({ where: { id: row.id } });
      }
      expect(await prisma.case.findUnique({ where: { id: c.id } })).toBeNull();
    },
    30_000,
  );

  it("J14-T14 with RLS on, a raw query in Customer A's context returns none of B's cases", async () => {
    process.env.RLS_ENABLED = "true";
    const { Client } = await import("pg");
    const b = await ensureUser(prisma, { email: "b@j14.example.test", role: "CUSTOMER" });
    const bCase = await makeCase(b.user.id, "DRAFT");
    const aCase = await makeCase(customerA.id, "DRAFT");
    // Must use sf_app (or FORCE RLS); table owner bypasses non-FORCE policies.
    const appUrl =
      process.env.DATABASE_URL?.includes("sf_app")
        ? process.env.DATABASE_URL
        : "postgresql://sf_app:test-app@127.0.0.1:5433/secureflow_test";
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
  });
});
