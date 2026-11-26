import { describe, expect, it } from "vitest";
import { POST as uploadPost } from "@/app/api/patients/[id]/documents/route";
import { callRoute } from "../helpers/call-route";
import {
  EXE_AS_PDF,
  ORIGIN,
  PDF,
  SVG_SCRIPT,
  formWithFile,
  loginAs,
  setupSecurityFixtures,
} from "./helpers/fixtures";

/**
 * AC-11 / AC-12 re-pointed to clinical documents (docs/07, FH-01). Healthcare limits are
 * docs/healthcare/05: category required, ≤ 20 MB, pdf/jpg/png by magic bytes. The Week 1
 * "≤ 5 files per case" rule belonged to the retired case model and has no healthcare equivalent.
 */
const fx = setupSecurityFixtures();

function upload(cookie: string, patientId: string, name: string, buf: Buffer, type?: string, headers: Record<string, string> = {}) {
  const form = formWithFile(name, buf, type);
  form.append("category", "OTHER_CLINICAL");
  return callRoute(uploadPost, {
    method: "POST",
    url: `http://localhost:3000/api/patients/${patientId}/documents`,
    headers: { cookie, origin: ORIGIN, ...headers },
    params: { id: patientId },
    body: form,
  });
}

describe("AC upload abuse", () => {
  it("AC-11 upload .exe-as-pdf / oversized / SVG script → rejected safely and audited", async () => {
    const p = fx.patients.patientA;
    const { cookie } = await loginAs(fx.users.customerA.email);

    const exe = await upload(cookie, p.id, "malware.pdf", EXE_AS_PDF);
    expect(exe.status).toBe(415);
    expect(await exe.text()).not.toMatch(/stack|node_modules|ENOENT/i);

    const big = Buffer.concat([Buffer.from("%PDF-"), Buffer.alloc(21 * 1024 * 1024)]);
    const oversized = await upload(cookie, p.id, "big.pdf", big, undefined, {
      "content-length": String(big.byteLength + 400),
    });
    expect(oversized.status).toBe(413);

    const svg = await upload(cookie, p.id, "x.svg", SVG_SCRIPT, "image/svg+xml");
    expect(svg.status).toBe(415);

    const rejected = await fx.prisma.auditEvent.findMany({
      where: { action: "DOCUMENT_UPLOAD_REJECTED", actorId: fx.users.customerA.id, patientId: p.id },
    });
    expect(rejected.length).toBeGreaterThanOrEqual(2); // exe + svg reach the inspector; 413 stops earlier
  });

  it("AC-12 path-traversal filename stored under a random key; name sanitised", async () => {
    const p = fx.patients.patientA;
    const { cookie } = await loginAs(fx.users.customerA.email);
    const res = await upload(cookie, p.id, "../../etc/passwd.pdf", PDF);
    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string };
    const row = await fx.prisma.clinicalDocument.findUniqueOrThrow({ where: { id: body.id } });
    expect(row.storageKey).not.toContain("etc");
    expect(row.storageKey).not.toContain("..");
    expect(row.storageKey).toMatch(new RegExp(`^patients/${p.id}/[0-9a-f-]{36}$`));
    expect(row.originalNameSanitised).toBe("passwd.pdf");
  });
});
