import { describe, expect, it } from "vitest";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as createPatient } from "@/app/api/patients/route";
import { POST as searchPatients } from "@/app/api/patients/search/route";
import { POST as revealInsurance } from "@/app/api/patients/[id]/reveal-insurance/route";
import { PATCH as patchPatient } from "@/app/api/patients/[id]/route";
import { callRoute } from "../helpers/call-route";
import { ensureUser } from "../helpers/auth";
import {
  CANARY_EMAIL,
  CANARY_NID,
  ORIGIN,
  captureLogs,
  loginAs,
  setupSecurityFixtures,
} from "./helpers/fixtures";

/** AC-13 re-pointed: canaries travel through healthcare patient flows (docs/07, FH-01). */
const fx = setupSecurityFixtures();
const CANARY_NAME = "Canary Fullname Leak";
const CANARY_PHONE = "+15559876543";
const CANARY_MEMBER = `INS-${CANARY_NID}`;

describe("AC log leakage", () => {
  it("AC-13 captured logs contain no canary name, phone, email, member ID, password, token or cookie", async () => {
    const { lines, restore } = captureLogs();
    try {
      await ensureUser(fx.prisma, { email: CANARY_EMAIL, role: "PATIENT", password: "CorrectHorseBattery!" });
      const { cookie: fdCookie, token: fdToken } = await loginAs(fx.users.frontDesk.email);
      const post = (route: typeof createPatient, url: string, body: unknown, params?: Record<string, string>) =>
        callRoute(route, {
          method: "POST",
          url,
          headers: { cookie: fdCookie, origin: ORIGIN, "content-type": "application/json" },
          params,
          body: JSON.stringify(body),
        });

      const created = await post(createPatient, "http://localhost:3000/api/patients", {
        legalName: CANARY_NAME,
        dateOfBirth: "1990-04-12",
        phone: CANARY_PHONE,
        email: CANARY_EMAIL,
        insuranceMemberId: CANARY_MEMBER,
      });
      expect(created.status).toBe(201);
      const { id } = (await created.json()) as { id: string };

      // Validation error with canaries in the body.
      await post(createPatient, "http://localhost:3000/api/patients", {
        legalName: CANARY_NAME,
        dateOfBirth: "not-a-date",
        phone: CANARY_PHONE,
        insuranceMemberId: CANARY_MEMBER,
      });
      await post(searchPatients, "http://localhost:3000/api/patients/search", { name: CANARY_NAME, dob: "1990-04-12" });
      await post(
        revealInsurance,
        `http://localhost:3000/api/patients/${id}/reveal-insurance`,
        { reason: "Verify coverage for canary check" },
        { id },
      );
      const row = await fx.prisma.patient.findUniqueOrThrow({ where: { id } });
      await callRoute(patchPatient, {
        method: "PATCH",
        url: `http://localhost:3000/api/patients/${id}`,
        headers: { cookie: fdCookie, origin: ORIGIN, "content-type": "application/json" },
        params: { id },
        body: JSON.stringify({ version: row.version, phone: CANARY_PHONE, legalName: CANARY_NAME }),
      });
      await callRoute(loginPost, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN },
        body: JSON.stringify({ email: CANARY_EMAIL, password: "CorrectHorseBattery!" }),
      });

      const blob = JSON.stringify(lines);
      expect(lines.length).toBeGreaterThan(0); // the logger really captured these requests
      for (const canary of [CANARY_NAME, CANARY_PHONE, CANARY_EMAIL, CANARY_MEMBER, CANARY_NID]) {
        expect(blob).not.toContain(canary);
      }
      expect(blob).not.toContain("CorrectHorseBattery!");
      expect(blob).not.toContain(fdToken);
      expect(blob).not.toMatch(/sf_session=/i);
      expect(blob).not.toMatch(/"cookie"\s*:/i);
    } finally {
      restore();
    }
  });
});
