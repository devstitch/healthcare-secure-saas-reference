import { describe, expect, it } from "vitest";
import { POST as uploadPost } from "@/app/api/cases/[id]/documents/route";
import { GET as downloadUrl } from "@/app/api/documents/[id]/download-url/route";
import { callRoute } from "../helpers/call-route";
import {
  ORIGIN,
  PDF,
  formWithFile,
  loginAs,
  makeCase,
  setupSecurityFixtures,
} from "./helpers/fixtures";

const fx = setupSecurityFixtures();

describe("AC files", () => {
  it("AC-10 signed download URL carries ≤60s expiry (storage denies after)", async () => {
    const c = await makeCase(fx.prisma, fx.users.customerA.id, {
      assignedToId: fx.users.teamT1.id,
    });
    const { cookie } = await loginAs(fx.users.customerA.email);
    const up = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: c.id },
      body: formWithFile("id.pdf", PDF),
    });
    expect(up.status).toBe(201);
    const { id: docId } = await up.json();
    const t1 = await loginAs(fx.users.teamT1.email);
    const res = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${docId}/download-url`,
      headers: { cookie: t1.cookie },
      params: { id: docId },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.expiresInSeconds).toBeLessThanOrEqual(60);
    expect(body.url).toMatch(/X-Amz-Expires=60/);
  });
});
