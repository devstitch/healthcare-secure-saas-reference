import { describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { POST as createPatient } from "@/app/api/patients/route";
import { GET as getPatient } from "@/app/api/patients/[id]/route";
import * as healthcareContext from "@/server/policy/healthcare-context";
import { callRoute } from "../helpers/call-route";
import { ORIGIN, loginAs, setupSecurityFixtures } from "./helpers/fixtures";

/** AC-14 re-pointed to healthcare patient routes (docs/07, FH-01). */
const fx = setupSecurityFixtures();

function assertSafeError(body: unknown) {
  const text = JSON.stringify(body);
  expect(text).not.toMatch(/at\s+\w+\s+\(/);
  expect(text).not.toMatch(/node_modules/);
  expect(text).not.toMatch(/prisma/i);
  expect(text).not.toMatch(/SELECT |INSERT |UPDATE /i);
  expect(text).not.toMatch(/D:\\|\/Users\/|\/home\//);
  expect(body).toHaveProperty("error.code");
  expect(body).toHaveProperty("error.message");
  expect(body).toHaveProperty("error.requestId");
}

describe("AC error leakage", () => {
  it("AC-14 malformed JSON, invalid UUID, forced DB error → contract only", async () => {
    const fd = await loginAs(fx.users.frontDesk.email);
    const malformed = await callRoute(createPatient, {
      method: "POST",
      url: "http://localhost:3000/api/patients",
      headers: { cookie: fd.cookie, origin: ORIGIN, "content-type": "application/json" },
      body: "{not-json",
    });
    expect(malformed.status).toBe(400);
    const malformedBody = await malformed.json();
    expect(malformedBody.error.code).toBe("VALIDATION_FAILED");
    assertSafeError(malformedBody);

    const { cookie } = await loginAs(fx.users.customerA.email);
    const badUuid = await callRoute(getPatient, {
      url: "http://localhost:3000/api/patients/not-a-uuid",
      headers: { cookie },
      params: { id: "not-a-uuid" },
    });
    expect(badUuid.status).toBe(400);
    assertSafeError(await badUuid.json());

    const spy = vi.spyOn(healthcareContext, "loadPatientAccess").mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("forced SELECT * FROM users at /secret/path", {
        code: "P2010",
        clientVersion: "test",
      }),
    );
    try {
      const id = fx.patients.patientA.id;
      const forced = await callRoute(getPatient, {
        url: `http://localhost:3000/api/patients/${id}`,
        headers: { cookie },
        params: { id },
      });
      expect(forced.status).toBe(500);
      const body = await forced.json();
      expect(body.error.code).toBe("INTERNAL");
      assertSafeError(body);
      expect(JSON.stringify(body)).not.toContain("/secret/path");
    } finally {
      spy.mockRestore();
    }
  });
});
