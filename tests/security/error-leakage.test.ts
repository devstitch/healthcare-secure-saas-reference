import { describe, expect, it } from "vitest";
import { GET as getOne } from "@/app/api/cases/[id]/route";
import { POST as createPost } from "@/app/api/cases/route";
import { callRoute } from "../helpers/call-route";
import { ORIGIN, loginAs, setupSecurityFixtures } from "./helpers/fixtures";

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
  it("AC-14 malformed JSON, invalid UUID, forced errors → contract only", async () => {
    const { cookie } = await loginAs(fx.users.customerA.email);

    const malformed = await callRoute(createPost, {
      method: "POST",
      url: "http://localhost:3000/api/cases",
      headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
      body: "{not-json",
    });
    expect(malformed.status).toBeGreaterThanOrEqual(400);
    assertSafeError(await malformed.json());

    const badUuid = await callRoute(getOne, {
      url: "http://localhost:3000/api/cases/not-a-uuid",
      headers: { cookie },
      params: { id: "not-a-uuid" },
    });
    expect(badUuid.status).toBe(400);
    assertSafeError(await badUuid.json());

    const missing = await callRoute(getOne, {
      url: `http://localhost:3000/api/cases/${crypto.randomUUID()}`,
      headers: { cookie },
      params: { id: crypto.randomUUID() },
    });
    expect(missing.status).toBe(404);
    assertSafeError(await missing.json());
  });
});
