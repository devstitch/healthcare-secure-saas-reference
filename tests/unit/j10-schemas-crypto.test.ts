import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  Assign,
  BreakGlass,
  CreateCase,
  IdParam,
  Login,
  Pagination,
  Register,
  Reveal,
  Transition,
  UpdateCase,
  UpdateUser,
} from "@/shared/schemas";
import {
  decrypt,
  encrypt,
  resetKeyringForTests,
  setKeyringForTests,
} from "@/server/crypto";
import { resetEnvCache } from "@/server/config/env";

const root = path.resolve(__dirname, "../..");

const validCase = {
  fullName: "Aria Testperson",
  dateOfBirth: "1990-04-12",
  phone: "+15551234567",
  address: { line1: "1 Main St", city: "Springfield", country: "US" },
  nationalId: "AB-1234-4417",
  reason: "Onboarding for verification",
};

describe("J10 schemas & field encryption", () => {
  afterEach(() => {
    resetKeyringForTests();
    resetEnvCache();
  });

  it("J10-T1 each schema accepts the valid example in docs/10 §3", () => {
    expect(CreateCase.safeParse(validCase).success).toBe(true);
    expect(UpdateCase.safeParse({ fullName: "New Name" }).success).toBe(true);
    expect(Transition.safeParse({ to: "SUBMITTED" }).success).toBe(true);
    expect(Reveal.safeParse({ field: "nationalId", reason: "Need to verify identity" }).success).toBe(
      true,
    );
    expect(Assign.safeParse({ assigneeId: "11111111-1111-4111-8111-111111111111" }).success).toBe(
      true,
    );
    expect(
      BreakGlass.safeParse({
        caseId: "11111111-1111-4111-8111-111111111111",
        reason: "Incident response requires full access now",
      }).success,
    ).toBe(true);
    expect(UpdateUser.safeParse({ role: "CLINICIAN" }).success).toBe(true);
    expect(UpdateUser.safeParse({ role: "PATIENT" }).success).toBe(false);
    expect(Login.safeParse({ email: "a@example.test", password: "CorrectHorse1!" }).success).toBe(
      true,
    );
    expect(Register.safeParse({ email: "a@example.test", password: "CorrectHorse1!" }).success).toBe(
      true,
    );
    expect(Pagination.safeParse({ page: "1", size: "20" }).success).toBe(true);
    expect(IdParam.safeParse({ id: "11111111-1111-4111-8111-111111111111" }).success).toBe(true);
  });

  it("J10-T2 each schema rejects unknown keys (AC-05 at schema level)", () => {
    expect(CreateCase.safeParse({ ...validCase, extra: 1 }).success).toBe(false);
    expect(Login.safeParse({ email: "a@example.test", password: "CorrectHorse1!", role: "ADMIN" }).success).toBe(
      false,
    );
    expect(Reveal.safeParse({ field: "nationalId", reason: "Need to verify identity", x: 1 }).success).toBe(
      false,
    );
  });

  it("J10-T3 UpdateCase rejects status, ownerId, assignedToId, role", () => {
    for (const banned of [
      { status: "APPROVED" },
      { ownerId: "11111111-1111-4111-8111-111111111111" },
      { assignedToId: "11111111-1111-4111-8111-111111111111" },
      { role: "ADMIN" },
    ]) {
      expect(UpdateCase.safeParse(banned).success).toBe(false);
    }
  });

  it("J10-T4 nationalId rejects lowercase, spaces, < 6 and > 20 chars", () => {
    expect(CreateCase.safeParse({ ...validCase, nationalId: "ab-1234" }).success).toBe(false);
    expect(CreateCase.safeParse({ ...validCase, nationalId: "AB 1234" }).success).toBe(false);
    expect(CreateCase.safeParse({ ...validCase, nationalId: "AB12" }).success).toBe(false);
    expect(CreateCase.safeParse({ ...validCase, nationalId: "A".repeat(21) }).success).toBe(false);
  });

  it("J10-T5 text with \\u0000 or control characters rejected", () => {
    expect(CreateCase.safeParse({ ...validCase, fullName: "Bad\u0000Name" }).success).toBe(false);
    expect(CreateCase.safeParse({ ...validCase, reason: "line\nbreak" }).success).toBe(false);
  });

  it("J10-T6 future DOB or age < 18 rejected", () => {
    expect(CreateCase.safeParse({ ...validCase, dateOfBirth: "2099-01-01" }).success).toBe(false);
    const recent = new Date();
    recent.setFullYear(recent.getFullYear() - 10);
    const iso = recent.toISOString().slice(0, 10);
    expect(CreateCase.safeParse({ ...validCase, dateOfBirth: iso }).success).toBe(false);
  });

  it("J10-T7 encrypt/decrypt round trip", () => {
    const caseId = "11111111-1111-4111-8111-111111111111";
    const ct = encrypt("AB-1234-4417", caseId);
    expect(ct.startsWith("v1:")).toBe(true);
    expect(decrypt(ct, caseId)).toBe("AB-1234-4417");
  });

  it("J10-T8 same plaintext twice → different ciphertexts", () => {
    const caseId = "11111111-1111-4111-8111-111111111111";
    const a = encrypt("SAME", caseId);
    const b = encrypt("SAME", caseId);
    expect(a).not.toBe(b);
  });

  it("J10-T9 decrypt with another caseId (AAD) → throws", () => {
    const ct = encrypt("SECRET", "11111111-1111-4111-8111-111111111111");
    expect(() => decrypt(ct, "22222222-2222-4222-8222-222222222222")).toThrow();
  });

  it("J10-T10 tampered ciphertext or tag → throws", () => {
    const caseId = "11111111-1111-4111-8111-111111111111";
    const ct = encrypt("SECRET", caseId);
    const parts = ct.split(":");
    parts[2] = Buffer.from("tampered").toString("base64");
    expect(() => decrypt(parts.join(":"), caseId)).toThrow();
    const parts2 = ct.split(":");
    parts2[3] = Buffer.alloc(16, 7).toString("base64");
    expect(() => decrypt(parts2.join(":"), caseId)).toThrow();
  });

  it("J10-T11 v1 value still decrypts after the current version becomes v2", () => {
    const caseId = "11111111-1111-4111-8111-111111111111";
    const v1Key = Buffer.alloc(32, 7);
    const v2Key = Buffer.alloc(32, 9);
    process.env.FIELD_ENCRYPTION_KEYRING = JSON.stringify({
      v1: v1Key.toString("base64"),
      v2: v2Key.toString("base64"),
    });
    process.env.FIELD_ENCRYPTION_KEY_VERSION = "v1";
    process.env.AUDIT_SEARCH_HMAC_KEY = v1Key.toString("base64");
    resetEnvCache();
    const ct = encrypt("LEGACY", caseId);
    expect(ct.startsWith("v1:")).toBe(true);

    process.env.FIELD_ENCRYPTION_KEY_VERSION = "v2";
    resetEnvCache();
    setKeyringForTests({ v1: v1Key });
    expect(decrypt(ct, caseId)).toBe("LEGACY");

    process.env.FIELD_ENCRYPTION_KEY_VERSION = "v1";
    resetEnvCache();
  });

  it("J10-T12 src/shared imports nothing from src/server (lint/import check)", () => {
    const sharedRoot = path.join(root, "src/shared");
    const offenders: string[] = [];
    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) {
          const text = fs.readFileSync(full, "utf8");
          if (/from\s+["']@\/server|from\s+["']\.\.\/server|from\s+["'].*src\/server/.test(text)) {
            offenders.push(path.relative(root, full));
          }
        }
      }
    }
    walk(sharedRoot);
    expect(offenders).toEqual([]);
  });
});
