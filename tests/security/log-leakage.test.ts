import { describe, expect, it } from "vitest";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as revealPost } from "@/app/api/cases/[id]/reveal/route";
import { callRoute } from "../helpers/call-route";
import {
  CANARY_EMAIL,
  CANARY_NID,
  ORIGIN,
  captureLogs,
  loginAs,
  makeCase,
  setupSecurityFixtures,
} from "./helpers/fixtures";
import { ensureUser } from "../helpers/auth";

const fx = setupSecurityFixtures();

describe("AC log leakage", () => {
  it("AC-13 captured logs contain no canary NID, email, password, token, or cookie", async () => {
    const { lines, restore } = captureLogs();
    try {
      await ensureUser(fx.prisma, {
        email: CANARY_EMAIL,
        role: "CUSTOMER",
        password: "CorrectHorseBattery!",
      });
      const c = await makeCase(fx.prisma, fx.users.customerA.id, {
        assignedToId: fx.users.teamT1.id,
        status: "IN_REVIEW",
        nationalId: CANARY_NID,
      });

      await callRoute(loginPost, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN },
        body: JSON.stringify({ email: CANARY_EMAIL, password: "CorrectHorseBattery!" }),
      });

      const { cookie, token } = await loginAs(fx.users.teamT1.email);
      await callRoute(revealPost, {
        method: "POST",
        url: `http://localhost:3000/api/cases/${c.id}/reveal`,
        headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id: c.id },
        body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
      });

      const blob = JSON.stringify(lines);
      expect(blob).not.toContain(CANARY_NID);
      expect(blob).not.toContain(CANARY_EMAIL);
      expect(blob).not.toContain("CorrectHorseBattery!");
      expect(blob).not.toContain(token);
      expect(blob).not.toMatch(/sf_session=/i);
      expect(blob).not.toMatch(/"cookie"\s*:/i);
    } finally {
      restore();
    }
  });
});
