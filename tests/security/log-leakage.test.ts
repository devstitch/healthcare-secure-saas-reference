import { describe, expect, it } from "vitest";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as createPost } from "@/app/api/cases/route";
import { PATCH as patchOne } from "@/app/api/cases/[id]/route";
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

const CANARY_NAME = "Canary Fullname Leak";
const CANARY_PHONE = "+15559876543";

describe("AC log leakage", () => {
  it("AC-13 captured logs contain no canary NID, email, password, token, or cookie", async () => {
    const { lines, restore } = captureLogs();
    try {
      await ensureUser(fx.prisma, {
        email: CANARY_EMAIL,
        role: "CUSTOMER",
        password: "CorrectHorseBattery!",
      });

      // Canaries travel through request bodies (create + validation error + patch + reveal).
      const { cookie: ownerCookie, token: ownerToken } = await loginAs(fx.users.customerA.email);
      const created = await callRoute(createPost, {
        method: "POST",
        url: "http://localhost:3000/api/cases",
        headers: { cookie: ownerCookie, origin: ORIGIN, "content-type": "application/json" },
        body: JSON.stringify({
          fullName: CANARY_NAME,
          dateOfBirth: "1990-04-12",
          phone: CANARY_PHONE,
          address: { line1: "1 Main", city: "Town", country: "US" },
          nationalId: CANARY_NID,
          reason: "Onboarding for canary log check",
        }),
      });
      expect(created.status).toBe(201);
      const { id: caseId } = await created.json();

      await callRoute(createPost, {
        method: "POST",
        url: "http://localhost:3000/api/cases",
        headers: { cookie: ownerCookie, origin: ORIGIN, "content-type": "application/json" },
        body: JSON.stringify({
          fullName: CANARY_NAME,
          dateOfBirth: "not-a-date",
          phone: CANARY_PHONE,
          address: { line1: "1", city: "X", country: "US" },
          nationalId: CANARY_NID,
          reason: "invalid on purpose",
        }),
      });

      await fx.prisma.case.update({
        where: { id: caseId },
        data: { assignedToId: fx.users.teamT1.id, status: "INFO_REQUESTED" },
      });

      await callRoute(patchOne, {
        method: "PATCH",
        url: `http://localhost:3000/api/cases/${caseId}`,
        headers: { cookie: ownerCookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id: caseId },
        body: JSON.stringify({
          fullName: CANARY_NAME,
          phone: CANARY_PHONE,
          reason: "Updated canary reason text",
        }),
      });

      await callRoute(loginPost, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN },
        body: JSON.stringify({ email: CANARY_EMAIL, password: "CorrectHorseBattery!" }),
      });

      const { cookie: t1Cookie, token: t1Token } = await loginAs(fx.users.teamT1.email);
      await callRoute(revealPost, {
        method: "POST",
        url: `http://localhost:3000/api/cases/${caseId}/reveal`,
        headers: { cookie: t1Cookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id: caseId },
        body: JSON.stringify({ field: "nationalId", reason: "Need to verify identity" }),
      });

      const blob = JSON.stringify(lines);
      expect(blob).not.toContain(CANARY_NID);
      expect(blob).not.toContain(CANARY_EMAIL);
      expect(blob).not.toContain(CANARY_NAME);
      expect(blob).not.toContain(CANARY_PHONE);
      expect(blob).not.toContain("CorrectHorseBattery!");
      expect(blob).not.toContain(ownerToken);
      expect(blob).not.toContain(t1Token);
      expect(blob).not.toMatch(/sf_session=/i);
      expect(blob).not.toMatch(/"cookie"\s*:/i);
    } finally {
      restore();
    }
  });
});
