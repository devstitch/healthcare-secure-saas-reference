import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { POST as careTeamPost } from "@/app/api/admin/care-team/route";
import { PATCH as usersPatch } from "@/app/api/admin/users/[id]/route";
import { GET as downloadUrl } from "@/app/api/documents/[id]/download-url/route";
import { callRoute } from "../helpers/call-route";
import { markSessionStepUp } from "../helpers/auth";
import {
  ORIGIN,
  deniedFor,
  loginAs,
  makeClinicalDocument,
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
  // AC-07 / AC-08 re-pointed from the retired assign / break-glass flow (docs/07, FH-01).
  it("AC-07 Clinician adds themself to a care team via the admin endpoint → 403 + ACCESS_DENIED", async () => {
    const { cookie } = await loginAs(fx.users.teamT2.email);
    const res = await callRoute(careTeamPost, {
      method: "POST",
      url: "http://localhost:3000/api/admin/care-team",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({
        patientId: fx.patients.patientA.id,
        staffUserId: fx.users.teamT2.id,
        relation: "PRIMARY",
      }),
    });
    expect(res.status).toBe(403);
    expect((await deniedFor(fx.prisma, fx.users.teamT2.id)).length).toBeGreaterThanOrEqual(1);
    const row = await fx.prisma.careTeamMember.findFirst({
      where: { patientId: fx.patients.patientA.id, staffUserId: fx.users.teamT2.id, active: true },
    });
    expect(row).toBeNull();
  });

  it("AC-08 Admin requests a clinical document download URL → 403/404, never a URL (admins get no clinical data)", async () => {
    const doc = await makeClinicalDocument(fx.prisma, fx.patients.patientA.id, fx.users.teamT1.id);
    const { cookie } = await loginAs(fx.users.adminX.email);
    const res = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${doc.id}/download-url`,
      headers: { cookie },
      params: { id: doc.id },
    });
    expect([403, 404]).toContain(res.status);
    expect(await res.text()).not.toMatch(/X-Amz/);
    expect((await deniedFor(fx.prisma, fx.users.adminX.id)).length).toBeGreaterThanOrEqual(1);
  });

  it("AC-09 Admin changes own role → 403; no audit mutate route exports", async () => {
    const { cookie, token } = await loginAs(fx.users.adminX.email);
    await markSessionStepUp(token);
    const roleRes = await callRoute(usersPatch, {
      method: "PATCH",
      url: `http://localhost:3000/api/admin/users/${fx.users.adminX.id}`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: fx.users.adminX.id },
      // A workforce role: the schema rejects PATIENT outright (FH-02), which would test the
      // schema (400) instead of the "admins cannot change their own role" rule (403).
      body: JSON.stringify({ role: "CLINICIAN" }),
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
