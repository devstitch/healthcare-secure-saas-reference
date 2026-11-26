import { describe, expect, it } from "vitest";
import { POST as uploadPost } from "@/app/api/patients/[id]/documents/route";
import { GET as downloadUrl } from "@/app/api/documents/[id]/download-url/route";
import { presignGet } from "@/server/storage/s3";
import { callRoute } from "../helpers/call-route";
import { ORIGIN, PDF, formWithFile, loginAs, setupSecurityFixtures } from "./helpers/fixtures";

/** AC-10 re-pointed to clinical documents (docs/07, FH-01). */
const fx = setupSecurityFixtures();

describe("AC files", () => {
  it("AC-10 expired signed download URL is denied by storage", async () => {
    const p = fx.patients.patientA;
    const { cookie } = await loginAs(fx.users.frontDesk.email);
    const form = formWithFile("id.pdf", PDF);
    form.append("category", "ID_CARD");
    const up = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/patients/${p.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: p.id },
      body: form,
    });
    expect(up.status).toBe(201);
    const { id: docId } = (await up.json()) as { id: string };

    const res = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${docId}/download-url`,
      headers: { cookie },
      params: { id: docId },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { url: string; expiresInSeconds: number };
    expect(body.expiresInSeconds).toBeLessThanOrEqual(60);
    expect(body.url).toMatch(/X-Amz-Expires=60/);

    const doc = await fx.prisma.clinicalDocument.findUniqueOrThrow({ where: { id: docId } });
    const shortUrl = await presignGet(doc.storageKey, 1, doc.originalNameSanitised);
    await new Promise((r) => setTimeout(r, 1500));
    const expired = await fetch(shortUrl);
    expect(expired.status).toBeGreaterThanOrEqual(400);
    expect(await expired.text()).toMatch(/AccessDenied|ExpiredToken|Request has expired|SignatureDoesNotMatch|403/i);
  }, 15_000);
});
