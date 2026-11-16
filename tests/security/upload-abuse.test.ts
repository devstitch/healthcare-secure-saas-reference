import { describe, expect, it } from "vitest";
import { POST as uploadPost } from "@/app/api/cases/[id]/documents/route";
import { callRoute } from "../helpers/call-route";
import {
  EXE_AS_PDF,
  ORIGIN,
  PDF,
  SVG_SCRIPT,
  formWithFile,
  loginAs,
  makeCase,
  setupSecurityFixtures,
} from "./helpers/fixtures";

const fx = setupSecurityFixtures();

describe("AC upload abuse", () => {
  it("AC-11 upload .exe-as-pdf / oversized / 6th file / SVG script → rejected safely", async () => {
    const c = await makeCase(fx.prisma, fx.users.customerA.id);
    const { cookie } = await loginAs(fx.users.customerA.email);

    const exe = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: c.id },
      body: formWithFile("malware.pdf", EXE_AS_PDF),
    });
    expect(exe.status).toBe(415);
    const exeBody = await exe.json();
    expect(JSON.stringify(exeBody)).not.toMatch(/stack|node_modules|ENOENT/i);

    const big = Buffer.concat([Buffer.from("%PDF-"), Buffer.alloc(11 * 1024 * 1024)]);
    const oversized = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: {
        cookie,
        origin: ORIGIN,
        "content-length": String(big.byteLength + 200),
      },
      params: { id: c.id },
      body: formWithFile("big.pdf", big),
    });
    expect(oversized.status).toBe(413);

    const svg = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: c.id },
      body: formWithFile("x.svg", SVG_SCRIPT, "image/svg+xml"),
    });
    expect(svg.status).toBe(415);

    for (let i = 0; i < 5; i++) {
      const ok = await callRoute(uploadPost, {
        method: "POST",
        url: `http://localhost:3000/api/cases/${c.id}/documents`,
        headers: { cookie, origin: ORIGIN },
        params: { id: c.id },
        body: formWithFile(`f${i}.pdf`, PDF),
      });
      expect(ok.status).toBe(201);
    }
    const sixth = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: c.id },
      body: formWithFile("f5.pdf", PDF),
    });
    expect(sixth.status).toBe(409);
  });

  it("AC-12 path-traversal filename stored under random key; name sanitised", async () => {
    const c = await makeCase(fx.prisma, fx.users.customerA.id);
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: c.id },
      body: formWithFile("../../etc/passwd.pdf", PDF),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    const row = await fx.prisma.document.findUniqueOrThrow({ where: { id: body.id } });
    expect(row.storageKey).not.toContain("etc");
    expect(row.storageKey).not.toContain("..");
    expect(row.storageKey).toMatch(new RegExp(`^cases/${c.id}/[0-9a-f-]{36}$`));
    expect(row.originalNameSanitised).toBe("passwd.pdf");
  });
});
