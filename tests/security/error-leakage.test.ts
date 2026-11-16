import { describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { GET as getOne } from "@/app/api/cases/[id]/route";
import { POST as createPost } from "@/app/api/cases/route";
import * as casesRepo from "@/server/repos/cases.repo";
import { callRoute } from "../helpers/call-route";
import { ORIGIN, loginAs, makeCase, setupSecurityFixtures } from "./helpers/fixtures";

const fx = setupSecurityFixtures();

function assertSafeError(body: unknown) {
  const text = JSON.stringify(body);
  expect(text).not.toMatch(/at\s+\w+\s+\(/);
  expect(text).not.toMatch(/node_modules/);
  expect(text).not.toMatch(/prisma/i);
  expect(text).not.toMatch(/SELECT |INSERT |UPDATE /i);
  expect(text).not.toMatch(/D:\\\\|\/Users\/|\/home\//);
  expect(body).toHaveProperty("error.code");
  expect(body).toHaveProperty("error.message");
  expect(body).toHaveProperty("error.requestId");
}

describe("AC error leakage", () => {
  it("AC-14 malformed JSON, invalid UUID, forced DB error → contract only", async () => {
    const { cookie } = await loginAs(fx.users.customerA.email);

    const malformed = await callRoute(createPost, {
      method: "POST",
      url: "http://localhost:3000/api/cases",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: "{not-json",
    });
    expect(malformed.status).toBe(400);
    const malformedBody = await malformed.json();
    expect(malformedBody.error.code).toBe("VALIDATION_FAILED");
    assertSafeError(malformedBody);

    const badUuid = await callRoute(getOne, {
      url: "http://localhost:3000/api/cases/not-a-uuid",
      headers: { cookie },
      params: { id: "not-a-uuid" },
    });
    expect(badUuid.status).toBe(400);
    assertSafeError(await badUuid.json());

    const c = await makeCase(fx.prisma, fx.users.customerA.id);
    const spy = vi.spyOn(casesRepo, "findById").mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("forced SELECT * FROM users at /secret/path", {
        code: "P2010",
        clientVersion: "test",
      }),
    );
    try {
      const forced = await callRoute(getOne, {
        url: `http://localhost:3000/api/cases/${c.id}`,
        headers: { cookie },
        params: { id: c.id },
      });
      expect(forced.status).toBe(500);
      const body = await forced.json();
      expect(body.error.code).toBe("INTERNAL");
      assertSafeError(body);
      expect(JSON.stringify(body)).not.toContain("SELECT");
      expect(JSON.stringify(body)).not.toContain("/secret/path");
    } finally {
      spy.mockRestore();
    }
  });
});
