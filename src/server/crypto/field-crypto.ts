import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { getEnv } from "@/server/config/env";

type Keyring = Map<string, Buffer>;

function loadKeyring(): Keyring {
  const env = getEnv();
  const current = Buffer.from(env.FIELD_ENCRYPTION_KEY, "base64");
  if (current.length !== 32) {
    throw new Error("FIELD_ENCRYPTION_KEY must decode to 32 bytes");
  }
  // Current version always present; older versions can be injected in tests via setKeyringForTests.
  const ring: Keyring = new Map([[env.FIELD_ENCRYPTION_KEY_VERSION, current]]);
  for (const [version, key] of testExtraKeys) {
    ring.set(version, key);
  }
  return ring;
}

let testExtraKeys: Keyring = new Map();

/** Test-only: add older key versions (e.g. v1 after current becomes v2). */
export function setKeyringForTests(extra: Record<string, Buffer> | Keyring): void {
  testExtraKeys = extra instanceof Map ? new Map(extra) : new Map(Object.entries(extra));
}

export function resetKeyringForTests(): void {
  testExtraKeys = new Map();
}

export function last4(value: string): string {
  const cleaned = value.replace(/[^A-Z0-9]/gi, "");
  return cleaned.slice(-4).padStart(4, "0");
}

/**
 * Encrypt plaintext with AES-256-GCM.
 * Format: `{version}:{iv_b64}:{ct_b64}:{tag_b64}` with AAD = caseId.
 */
export function encrypt(plain: string, caseId: string): string {
  const env = getEnv();
  const version = env.FIELD_ENCRYPTION_KEY_VERSION;
  const key = loadKeyring().get(version);
  if (!key) throw new Error("encryption key missing");

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(caseId, "utf8"));
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${version}:${iv.toString("base64")}:${ct.toString("base64")}:${tag.toString("base64")}`;
}

export function decrypt(value: string, caseId: string): string {
  const parts = value.split(":");
  if (parts.length !== 4) throw new Error("invalid_ciphertext");
  const [version, ivB64, ctB64, tagB64] = parts;
  const key = loadKeyring().get(version!);
  if (!key) throw new Error("unknown_key_version");

  const iv = Buffer.from(ivB64!, "base64");
  const ct = Buffer.from(ctB64!, "base64");
  const tag = Buffer.from(tagB64!, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from(caseId, "utf8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}
