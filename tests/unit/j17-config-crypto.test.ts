import { describe, expect, it, beforeEach } from "vitest";
import {
  ConfigError,
  ENV_SCHEMA_KEYS,
  loadEnv,
  readEnvExampleKeys,
  resetEnvCache,
} from "@/server/config/env";
import {
  decrypt,
  decryptJson,
  encrypt,
  encryptJson,
  planReencrypt,
  reencrypt,
  reloadCryptoEnvForTests,
  resetKeyringForTests,
  setKeyringForTests,
} from "@/server/crypto";
import { applyTestEnv } from "../helpers/test-env";

function keyringFor(map: Record<string, string>): string {
  return JSON.stringify(map);
}

function prodBase(overrides: Record<string, string> = {}): NodeJS.ProcessEnv {
  const key = Buffer.alloc(32, 9).toString("base64");
  return {
    NODE_ENV: "production",
    PORT: "3000",
    LOG_LEVEL: "info",
    APP_ORIGIN: "https://app.example.test",
    POSTGRES_PASSWORD: "prod-postgres-pass",
    SF_APP_PASSWORD: "prod-app-pass",
    SF_MIGRATOR_PASSWORD: "prod-migrator-pass",
    DATABASE_URL: "postgresql://sf_app:x@db.example.test:5432/secureflow?sslmode=verify-full",
    DATABASE_MIGRATOR_URL:
      "postgresql://sf_migrator:x@db.example.test:5432/secureflow?sslmode=verify-full",
    FIELD_ENCRYPTION_KEYRING: keyringFor({ v1: key }),
    FIELD_ENCRYPTION_KEY_VERSION: "v1",
    MFA_ISSUER: "SecureFlow",
    MFA_SECRET_KEY_VERSION: "v1",
    STAFF_IDLE_TIMEOUT_MIN: "15",
    PATIENT_IDLE_TIMEOUT_MIN: "30",
    AUDIT_SEARCH_HMAC_KEY: key,
    RETENTION_POLICY_PATH: "config/retention-policy.json",
    VENDOR_AI_ENABLED: "false",
    VENDOR_AI_ADAPTER: "mock",
    VENDOR_AI_BASE_URL: "",
    VENDOR_AI_API_KEY: "prod-vendor-key",
    VENDOR_AI_BAA_REFERENCE: "",
    S3_ENDPOINT: "https://s3.example.test",
    S3_BUCKET: "secureflow-documents",
    S3_ACCESS_KEY_ID: "prod-access-key",
    S3_SECRET_ACCESS_KEY: "prod-secret-key-long",
    COOKIE_SECURE: "true",
    TRUST_PROXY: "true",
    RLS_ENABLED: "false",
    ...overrides,
  };
}

beforeEach(() => {
  resetEnvCache();
  resetKeyringForTests();
  applyTestEnv();
  reloadCryptoEnvForTests();
});

describe("J17 config, keyring & TLS", () => {
  it("J17-T1 (HC-20) production config without sslmode=verify-full → boot fails", () => {
    expect(() =>
      loadEnv(
        prodBase({
          DATABASE_URL: "postgresql://sf_app:x@db.example.test:5432/secureflow",
        }),
      ),
    ).toThrow(/DATABASE_URL/);
  });

  it("J17-T2 (HC-20) production config with http:// storage or vendor URL → boot fails", () => {
    expect(() => loadEnv(prodBase({ S3_ENDPOINT: "http://s3.example.test" }))).toThrow(/S3_ENDPOINT/);
    expect(() =>
      loadEnv(
        prodBase({
          VENDOR_AI_ENABLED: "true",
          VENDOR_AI_ADAPTER: "http",
          VENDOR_AI_BAA_REFERENCE: "BAA-1",
          VENDOR_AI_BASE_URL: "http://vendor.example.test",
        }),
      ),
    ).toThrow(/VENDOR_AI_BASE_URL/);
  });

  it("J17-T3 VENDOR_AI_ENABLED=true without BAA reference → boot fails", () => {
    expect(() =>
      loadEnv(
        prodBase({
          VENDOR_AI_ENABLED: "true",
          VENDOR_AI_ADAPTER: "http",
          VENDOR_AI_BASE_URL: "https://vendor.example.test",
          VENDOR_AI_BAA_REFERENCE: "",
        }),
      ),
    ).toThrow(/VENDOR_AI_BAA_REFERENCE/);
  });

  it("J17-T4 keyring missing current version → boot fails; error names the variable, not values", () => {
    const key = Buffer.alloc(32, 3).toString("base64");
    try {
      loadEnv(
        prodBase({
          FIELD_ENCRYPTION_KEYRING: keyringFor({ v1: key }),
          FIELD_ENCRYPTION_KEY_VERSION: "v2",
        }),
      );
      expect.unreachable("should throw");
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      const message = (error as ConfigError).message;
      expect(message).toMatch(/FIELD_ENCRYPTION_KEYRING/);
      expect(message).not.toContain(key);
    }
  });

  it("J17-T5 encrypt/decrypt JSON round trip; wrong AAD fails; tampered tag fails", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const payload = { medications: "PHI-CANARY-MED-7731", allergies: ["none"] };
    const ct = encryptJson(payload, id);
    expect(decryptJson(ct, id)).toEqual(payload);
    expect(() => decryptJson(ct, "22222222-2222-4222-8222-222222222222")).toThrow();
    const parts = ct.split(":");
    parts[3] = Buffer.from("tampered-tag-!!!!").toString("base64");
    expect(() => decrypt(parts.join(":"), id)).toThrow();
  });

  it("J17-T6 value written with v1 decrypts after current version becomes v2; reencrypt dry-run reports counts and changes nothing", () => {
    const id = "33333333-3333-4333-8333-333333333333";
    const v1 = Buffer.alloc(32, 7);
    const v2 = Buffer.alloc(32, 9);
    process.env.FIELD_ENCRYPTION_KEYRING = keyringFor({
      v1: v1.toString("base64"),
      v2: v2.toString("base64"),
    });
    process.env.FIELD_ENCRYPTION_KEY_VERSION = "v1";
    process.env.AUDIT_SEARCH_HMAC_KEY = v1.toString("base64");
    reloadCryptoEnvForTests();

    const legacy = encrypt("LEGACY", id);
    expect(legacy.startsWith("v1:")).toBe(true);

    process.env.FIELD_ENCRYPTION_KEY_VERSION = "v2";
    reloadCryptoEnvForTests();
    setKeyringForTests({ v1 });

    expect(decrypt(legacy, id)).toBe("LEGACY");
    const plan = planReencrypt(
      [{ table: "Case", id, field: "nationalIdEnc", ciphertext: legacy }],
      { dryRun: true },
    );
    expect(plan.dryRun).toBe(true);
    expect(plan.wouldChange).toBe(1);
    expect(plan.changed).toBe(0);
    expect(decrypt(legacy, id)).toBe("LEGACY");
    expect(reencrypt(legacy, id).startsWith("v2:")).toBe(true);
  });

  it("J17-T7 every env key in env.ts exists in .env.example and vice versa", () => {
    expect([...ENV_SCHEMA_KEYS].sort()).toEqual(readEnvExampleKeys().sort());
  });
});
