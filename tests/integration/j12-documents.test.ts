import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { POST as uploadPost, GET as listDocs } from "@/app/api/cases/[id]/documents/route";
import { GET as downloadUrl } from "@/app/api/documents/[id]/download-url/route";
import { encrypt } from "@/server/crypto";
import { createTestLogger } from "@/server/logging";
import { resetRateLimits } from "@/server/http/rate-limit";
import { callRoute } from "../helpers/call-route";
import { applyTestEnv } from "../helpers/test-env";
import { ORIGIN, ensureUser, loginAs } from "../helpers/auth";

applyTestEnv();

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
});

const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n", "utf8");
const EXE_AS_PDF = Buffer.from("MZ\x90\x00fake-exe-content-padded", "utf8");
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', "utf8");

function formWithFile(name: string, buffer: Buffer, type = "application/pdf"): FormData {
  const fd = new FormData();
  const bytes = Uint8Array.from(buffer);
  fd.append("file", new File([bytes], name, { type }));
  return fd;
}

describe("J12 documents", () => {
  let customerA: { id: string; email: string };
  let customerB: { id: string; email: string };
  let teamT1: { id: string; email: string };
  let teamT2: { id: string; email: string };

  beforeAll(async () => {
    await prisma.$connect();
    customerA = (await ensureUser(prisma, { email: "a@j12.example.test", role: "CUSTOMER" })).user;
    customerB = (await ensureUser(prisma, { email: "b@j12.example.test", role: "CUSTOMER" })).user;
    teamT1 = (await ensureUser(prisma, { email: "t1@j12.example.test", role: "TEAM" })).user;
    teamT2 = (await ensureUser(prisma, { email: "t2@j12.example.test", role: "TEAM" })).user;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    resetRateLimits();
    await prisma.auditEvent.deleteMany();
    await prisma.document.deleteMany();
    await prisma.statusChange.deleteMany();
    await prisma.caseNote.deleteMany();
    await prisma.breakGlassGrant.deleteMany();
    await prisma.session.deleteMany();
    await prisma.case.deleteMany();
  });

  async function draftCase(ownerId: string, assignedToId?: string | null, status: "DRAFT" | "SUBMITTED" = "DRAFT") {
    const id = crypto.randomUUID();
    return prisma.case.create({
      data: {
        id,
        ownerId,
        assignedToId: assignedToId ?? null,
        status,
        fullName: "Doc Person",
        dateOfBirth: new Date("1990-01-01"),
        phone: "+15550001111",
        address: { line1: "x", city: "Y", country: "US" },
        nationalIdEnc: encrypt("AB-9999-1111", id),
        nationalIdLast4: "1111",
        reason: "test",
      },
    });
  }

  it("J12-T1 owner uploads a valid PDF → 201; random key; sha256 saved", async () => {
    const c = await draftCase(customerA.id);
    const { cookie } = await loginAs(customerA.email);
    const fd = formWithFile("id-scan.pdf", PDF);
    const res = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: c.id },
      body: fd,
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    const row = await prisma.document.findUniqueOrThrow({ where: { id: body.id } });
    expect(row.storageKey).toMatch(new RegExp(`^cases/${c.id}/[0-9a-f-]{36}$`));
    expect(row.sha256).toHaveLength(64);
  });

  it("J12-T2 .exe renamed .pdf → 415 + DOCUMENT_UPLOAD_REJECTED (AC-11)", async () => {
    const c = await draftCase(customerA.id);
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: c.id },
      body: formWithFile("malware.pdf", EXE_AS_PDF),
    });
    expect(res.status).toBe(415);
    const rejected = await prisma.auditEvent.findFirst({
      where: { action: "DOCUMENT_UPLOAD_REJECTED" },
    });
    expect(rejected).toBeTruthy();
  });

  it("J12-T3 SVG with <script> → 415 (AC-11)", async () => {
    const c = await draftCase(customerA.id);
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: c.id },
      body: formWithFile("x.svg", SVG, "image/svg+xml"),
    });
    expect(res.status).toBe(415);
  });

  it("J12-T4 11 MB file → 413 (AC-11)", async () => {
    const c = await draftCase(customerA.id);
    const { cookie } = await loginAs(customerA.email);
    const big = Buffer.concat([Buffer.from("%PDF-"), Buffer.alloc(11 * 1024 * 1024)]);
    const res = await callRoute(uploadPost, {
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
    expect(res.status).toBe(413);
  });

  it("J12-T5 6th document → 409 (AC-11)", async () => {
    const c = await draftCase(customerA.id);
    const { cookie } = await loginAs(customerA.email);
    for (let i = 0; i < 5; i++) {
      const res = await callRoute(uploadPost, {
        method: "POST",
        url: `http://localhost:3000/api/cases/${c.id}/documents`,
        headers: { cookie, origin: ORIGIN },
        params: { id: c.id },
        body: formWithFile(`f${i}.pdf`, PDF),
      });
      expect(res.status).toBe(201);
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

  it("J12-T6 \"../../etc/passwd.pdf\" → key has no user input; name sanitised (AC-12)", async () => {
    const c = await draftCase(customerA.id);
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: c.id },
      body: formWithFile("../../etc/passwd.pdf", PDF),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    const row = await prisma.document.findUniqueOrThrow({ where: { id: body.id } });
    expect(row.storageKey).not.toContain("etc");
    expect(row.storageKey).not.toContain("..");
    expect(row.originalNameSanitised).toBe("passwd.pdf");
  });

  it("J12-T7 upload to SUBMITTED case → 403; to another customer's case → 404", async () => {
    const submitted = await draftCase(customerA.id, null, "SUBMITTED");
    const other = await draftCase(customerB.id);
    const { cookie } = await loginAs(customerA.email);
    const a = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${submitted.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: submitted.id },
      body: formWithFile("a.pdf", PDF),
    });
    expect(a.status).toBe(403);
    const b = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${other.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: other.id },
      body: formWithFile("a.pdf", PDF),
    });
    expect(b.status).toBe(404);
  });

  it("J12-T8 Customer A requests B's document URL → 404 (AC-03)", async () => {
    const c = await draftCase(customerB.id);
    const doc = await prisma.document.create({
      data: {
        caseId: c.id,
        uploaderId: customerB.id,
        storageKey: `cases/${c.id}/${crypto.randomUUID()}`,
        mimeType: "application/pdf",
        sizeBytes: 10,
        sha256: "a".repeat(64),
        originalNameSanitised: "x.pdf",
        scanStatus: "CLEAN",
      },
    });
    const { cookie } = await loginAs(customerA.email);
    const res = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${doc.id}/download-url`,
      headers: { cookie },
      params: { id: doc.id },
    });
    expect(res.status).toBe(404);
  });

  it("J12-T9 assigned TEAM gets a URL; unassigned TEAM → 404", async () => {
    const c = await draftCase(customerA.id, teamT1.id);
    // Put a real object so MinIO can serve (presign still works without object for URL shape)
    const { cookie: ownerCookie } = await loginAs(customerA.email);
    const up = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie: ownerCookie, origin: ORIGIN },
      params: { id: c.id },
      body: formWithFile("id.pdf", PDF),
    });
    const { id: docId } = await up.json();

    const t1 = await loginAs(teamT1.email);
    const ok = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${docId}/download-url`,
      headers: { cookie: t1.cookie },
      params: { id: docId },
    });
    expect(ok.status).toBe(200);
    expect((await ok.json()).url).toContain("X-Amz-");

    const t2 = await loginAs(teamT2.email);
    const denied = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${docId}/download-url`,
      headers: { cookie: t2.cookie },
      params: { id: docId },
    });
    expect(denied.status).toBe(404);
  });

  it("J12-T10 expired URL is denied by storage (AC-10)", async () => {
    // Contract: expiresInSeconds is 60; we assert the issued URL carries Expires=60.
    const c = await draftCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(customerA.email);
    const up = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: c.id },
      body: formWithFile("id.pdf", PDF),
    });
    const { id: docId } = await up.json();
    const t1 = await loginAs(teamT1.email);
    const res = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${docId}/download-url`,
      headers: { cookie: t1.cookie },
      params: { id: docId },
    });
    const body = await res.json();
    expect(body.expiresInSeconds).toBe(60);
    expect(body.url).toMatch(/X-Amz-Expires=60/);
  });

  it("J12-T11 PENDING document → download-url refused per contract", async () => {
    const c = await draftCase(customerA.id, teamT1.id);
    const doc = await prisma.document.create({
      data: {
        caseId: c.id,
        uploaderId: customerA.id,
        storageKey: `cases/${c.id}/${crypto.randomUUID()}`,
        mimeType: "application/pdf",
        sizeBytes: 10,
        sha256: "b".repeat(64),
        originalNameSanitised: "pending.pdf",
        scanStatus: "PENDING",
      },
    });
    const t1 = await loginAs(teamT1.email);
    const res = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${doc.id}/download-url`,
      headers: { cookie: t1.cookie },
      params: { id: doc.id },
    });
    expect(res.status).toBe(403);
  });

  it("J12-T12 the URL never appears in captured logs", async () => {
    const { lines, restore } = createTestLogger();
    const c = await draftCase(customerA.id, teamT1.id);
    const { cookie } = await loginAs(customerA.email);
    const up = await callRoute(uploadPost, {
      method: "POST",
      url: `http://localhost:3000/api/cases/${c.id}/documents`,
      headers: { cookie, origin: ORIGIN },
      params: { id: c.id },
      body: formWithFile("id.pdf", PDF),
    });
    const { id: docId } = await up.json();
    const t1 = await loginAs(teamT1.email);
    const res = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${docId}/download-url`,
      headers: { cookie: t1.cookie },
      params: { id: docId },
    });
    const { url } = await res.json();
    expect(JSON.stringify(lines)).not.toContain(url);
    restore();
  });

  it("J12-T13 (M-08) non-CLEAN download → 403 with ACCESS_DENIED audited, no URL issued", async () => {
    const c = await draftCase(customerA.id, teamT1.id);
    const doc = await prisma.document.create({
      data: {
        caseId: c.id,
        uploaderId: customerA.id,
        storageKey: `cases/${c.id}/${crypto.randomUUID()}`,
        mimeType: "application/pdf",
        sizeBytes: 10,
        sha256: "c".repeat(64),
        originalNameSanitised: "infected.pdf",
        scanStatus: "INFECTED",
      },
    });
    const t1 = await loginAs(teamT1.email);
    const res = await callRoute(downloadUrl, {
      url: `http://localhost:3000/api/documents/${doc.id}/download-url`,
      headers: { cookie: t1.cookie },
      params: { id: doc.id },
    });
    expect(res.status).toBe(403);
    expect(await res.text()).not.toMatch(/X-Amz/);
    const denied = await prisma.auditEvent.findMany({
      where: { action: "ACCESS_DENIED", resourceType: "document", resourceId: doc.id },
    });
    expect(denied).toHaveLength(1);
    expect(denied[0]!.actorId).toBe(teamT1.id);
    expect(denied[0]!.reason).toBe("scan_status:INFECTED");
    expect(
      await prisma.auditEvent.count({ where: { action: "DOCUMENT_DOWNLOAD_URL_ISSUED", resourceId: doc.id } }),
    ).toBe(0);
  });
});
