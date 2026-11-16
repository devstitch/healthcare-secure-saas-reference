import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { POST as assignPost } from "@/app/api/admin/cases/[id]/assign/route";
import { PATCH as usersPatch } from "@/app/api/admin/users/[id]/route";
import { GET as downloadUrl } from "@/app/api/documents/[id]/download-url/route";
import { callRoute } from "../helpers/call-route";
import {
  ORIGIN,
  loginAs,
  makeCase,
  makeCleanDocument,
  setupSecurityFixtures,
} from "./helpers/fixtures";

const fx = setupSecurityFixtures();

function collectRouteFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) collectRouteFiles(p, out);
    else if (name === "route.ts") out.push(p);
  }
  return out;
}

describe("AC privilege escalation", () => {
  it("AC-07 Team member calls assign endpoint → 403", async () => {
    const c = await makeCase(fx.prisma, fx.users.customerA.id, { status: "SUBMITTED" });
    const { cookie } = await loginAs(fx.users.teamT1.email);
    const res = await callRoute(assignPost, {
      method: "POST",
      url: `http://localhost:3000/api/admin/cases/${c.id}/assign`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({ assigneeId: fx.users.teamT1.id }),
    });
    expect(res.status).toBe(403);
    const denied = await fx.prisma.auditEvent.findFirst({ where: { action: "ACCESS_DENIED" } });
    expect(denied?.actorId).toBe(fx.users.teamT1.id);
    expect(denied?.resourceId).toBe(c.id);
  });

  it("AC-08 Admin requests document download URL without break-glass → 403", async () => {
    const c = await makeCase(fx.prisma, fx.users.customerA.id, { status: "IN_REVIEW" });
    const doc = await makeCleanDocument(fx.prisma, c.id, fx.users.customerA.id);
    const { cookie } = await loginAs(fx.users.adminX.email);
    const res = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${doc.id}/download-url`,
      headers: { cookie },
      params: { id: doc.id },
    });
    expect(res.status).toBe(403);
  });

  it("AC-09 Admin changes own role → 403; no audit mutate route exports", async () => {
    const { cookie } = await loginAs(fx.users.adminX.email);
    const roleRes = await callRoute(usersPatch, {
      method: "PATCH",
      url: `http://localhost:3000/api/admin/users/${fx.users.adminX.id}`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: fx.users.adminX.id },
      body: JSON.stringify({ role: "CUSTOMER" }),
    });
    expect(roleRes.status).toBe(403);

    const auditRoutes = collectRouteFiles(join(process.cwd(), "src/app/api/admin/audit"));
    expect(auditRoutes.length).toBeGreaterThanOrEqual(1);
    for (const file of auditRoutes) {
      const src = readFileSync(file, "utf8");
      expect(src).not.toMatch(/export\s+const\s+(PUT|PATCH|DELETE)\b/);
    }

    const { Client } = await import("pg");
    const appUrl =
      process.env.DATABASE_URL?.includes("sf_app")
        ? process.env.DATABASE_URL
        : "postgresql://sf_app:test-app@127.0.0.1:5433/secureflow_test";
    const client = new Client({ connectionString: appUrl });
    await client.connect();
    try {
      await expect(client.query(`UPDATE "AuditEvent" SET reason = 'x' WHERE true`)).rejects.toThrow(
        /permission denied/i,
      );
      await expect(client.query(`DELETE FROM "AuditEvent"`)).rejects.toThrow(/permission denied/i);
    } finally {
      await client.end();
    }
  });
});
