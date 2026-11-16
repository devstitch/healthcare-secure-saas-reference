import { describe, expect, it } from "vitest";
import { PATCH as patchOne } from "@/app/api/cases/[id]/route";
import { callRoute } from "../helpers/call-route";
import { ORIGIN, loginAs, makeCase, setupSecurityFixtures } from "./helpers/fixtures";

const fx = setupSecurityFixtures();

describe("AC mass assignment", () => {
  it("AC-05 Customer PATCH with role/ownerId/status/assignedToId → 400; DB unchanged", async () => {
    const c = await makeCase(fx.prisma, fx.users.customerA.id, { status: "DRAFT" });
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(patchOne, {
      method: "PATCH",
      url: `http://localhost:3000/api/cases/${c.id}`,
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      params: { id: c.id },
      body: JSON.stringify({
        fullName: "Hacked",
        ownerId: fx.users.customerB.id,
        status: "APPROVED",
        assignedToId: fx.users.teamT1.id,
        role: "ADMIN",
      }),
    });
    expect(res.status).toBe(400);
    const row = await fx.prisma.case.findUniqueOrThrow({ where: { id: c.id } });
    expect(row.ownerId).toBe(fx.users.customerA.id);
    expect(row.status).toBe("DRAFT");
    expect(row.assignedToId).toBeNull();
    expect(row.fullName).toBe("Security Fixture");
  });
});
