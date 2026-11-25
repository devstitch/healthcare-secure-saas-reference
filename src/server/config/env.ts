import "server-only";

import { z } from "zod";
import fs from "node:fs";
import path from "node:path";

/** Placeholder values from .env.example — rejected outside development/test. */
const EXAMPLE_PLACEHOLDERS = {
  FIELD_ENCRYPTION_KEYRING: '{"v1":"REPLACE_WITH_32_BYTE_BASE64_KEY"}',
  S3_ACCESS_KEY_ID: "change-me-access-key",
  S3_SECRET_ACCESS_KEY: "change-me-secret-key",
  POSTGRES_PASSWORD: "change-me-postgres",
  SF_APP_PASSWORD: "change-me-app",
  SF_MIGRATOR_PASSWORD: "change-me-migrator",
  AUDIT_SEARCH_HMAC_KEY: "REPLACE_WITH_32_BYTE_BASE64_KEY",
  VENDOR_AI_API_KEY: "change-me-vendor-ai-key",
} as const;

function isProdLike(nodeEnv: string): boolean {
  return nodeEnv === "production";
}

function exactOrigin(value: string, ctx: z.RefinementCtx): void {
  if (value.includes("*")) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "APP_ORIGIN must not contain '*'" });
    return;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "APP_ORIGIN must be a valid absolute origin" });
    return;
  }
  if (url.pathname !== "/" && url.pathname !== "") {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "APP_ORIGIN must not include a path" });
  }
  if (url.search || url.hash) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "APP_ORIGIN must not include query or hash" });
  }
  if (value.endsWith("/") && url.pathname === "/") {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "APP_ORIGIN must not include a path" });
  }
}

/** Parse FIELD_ENCRYPTION_KEYRING JSON → version → 32-byte key. Never log values. */
export function parseKeyringJson(
  raw: string,
): { ok: true; ring: Map<string, Buffer> } | { ok: false; message: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, message: "FIELD_ENCRYPTION_KEYRING must be valid JSON" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, message: "FIELD_ENCRYPTION_KEYRING must be a JSON object" };
  }
  const ring = new Map<string, Buffer>();
  for (const [version, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (!/^v\d+$/.test(version)) {
      return { ok: false, message: "FIELD_ENCRYPTION_KEYRING keys must match vN" };
    }
    if (typeof value !== "string") {
      return { ok: false, message: "FIELD_ENCRYPTION_KEYRING values must be base64 strings" };
    }
    let keyBytes: Buffer;
    try {
      keyBytes = Buffer.from(value, "base64");
    } catch {
      return { ok: false, message: "FIELD_ENCRYPTION_KEYRING values must be valid base64" };
    }
    if (keyBytes.length !== 32) {
      return {
        ok: false,
        message: "FIELD_ENCRYPTION_KEYRING values must decode to exactly 32 bytes",
      };
    }
    ring.set(version, keyBytes);
  }
  if (ring.size === 0) {
    return { ok: false, message: "FIELD_ENCRYPTION_KEYRING must contain at least one version" };
  }
  return { ok: true, ring };
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]),
    PORT: z.coerce.number().int().positive().default(3000),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]),
    APP_ORIGIN: z.string().superRefine(exactOrigin),
    POSTGRES_PASSWORD: z.string().min(8),
    SF_APP_PASSWORD: z.string().min(4),
    SF_MIGRATOR_PASSWORD: z.string().min(4),
    DATABASE_URL: z.string().min(1),
    DATABASE_MIGRATOR_URL: z.string().min(1),
    FIELD_ENCRYPTION_KEYRING: z.string().min(1),
    FIELD_ENCRYPTION_KEY_VERSION: z.string().regex(/^v\d+$/),
    MFA_ISSUER: z.string().min(1).default("SecureFlow"),
    MFA_SECRET_KEY_VERSION: z.string().regex(/^v\d+$/).default("v1"),
    STAFF_IDLE_TIMEOUT_MIN: z.coerce.number().int().positive().default(15),
    PATIENT_IDLE_TIMEOUT_MIN: z.coerce.number().int().positive().default(30),
    AUDIT_SEARCH_HMAC_KEY: z.string().min(1),
    RETENTION_POLICY_PATH: z.string().min(1).default("config/retention-policy.json"),
    VENDOR_AI_ENABLED: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    VENDOR_AI_ADAPTER: z.enum(["mock", "http"]).default("mock"),
    VENDOR_AI_BASE_URL: z.string().default(""),
    VENDOR_AI_API_KEY: z.string().default(""),
    VENDOR_AI_BAA_REFERENCE: z.string().default(""),
    S3_ENDPOINT: z.string().url(),
    S3_BUCKET: z.string().min(1),
    S3_ACCESS_KEY_ID: z.string().min(1),
    S3_SECRET_ACCESS_KEY: z.string().min(1),
    COOKIE_SECURE: z
      .enum(["true", "false"])
      .transform((v) => v === "true"),
    TRUST_PROXY: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    RLS_ENABLED: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
  })
  .superRefine((data, ctx) => {
    const ring = parseKeyringJson(data.FIELD_ENCRYPTION_KEYRING);
    if (!ring.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["FIELD_ENCRYPTION_KEYRING"],
        message: ring.message,
      });
    } else if (!ring.ring.has(data.FIELD_ENCRYPTION_KEY_VERSION)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["FIELD_ENCRYPTION_KEYRING"],
        message: "FIELD_ENCRYPTION_KEYRING must contain FIELD_ENCRYPTION_KEY_VERSION",
      });
    } else if (!ring.ring.has(data.MFA_SECRET_KEY_VERSION)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["MFA_SECRET_KEY_VERSION"],
        message: "FIELD_ENCRYPTION_KEYRING must contain MFA_SECRET_KEY_VERSION",
      });
    }

    try {
      const hmac = Buffer.from(data.AUDIT_SEARCH_HMAC_KEY, "base64");
      if (hmac.length !== 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["AUDIT_SEARCH_HMAC_KEY"],
          message: "AUDIT_SEARCH_HMAC_KEY must decode to exactly 32 bytes",
        });
      }
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AUDIT_SEARCH_HMAC_KEY"],
        message: "AUDIT_SEARCH_HMAC_KEY must be valid base64",
      });
    }

    if (data.VENDOR_AI_ENABLED) {
      if (!data.VENDOR_AI_BAA_REFERENCE.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["VENDOR_AI_BAA_REFERENCE"],
          message: "VENDOR_AI_BAA_REFERENCE is required when VENDOR_AI_ENABLED=true",
        });
      }
      if (data.VENDOR_AI_ADAPTER !== "http") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["VENDOR_AI_ADAPTER"],
          message: 'VENDOR_AI_ADAPTER must be "http" when VENDOR_AI_ENABLED=true',
        });
      }
    }

    if (isProdLike(data.NODE_ENV)) {
      if (data.LOG_LEVEL === "debug" || data.LOG_LEVEL === "trace") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["LOG_LEVEL"],
          message: "LOG_LEVEL=debug is rejected in production",
        });
      }
      if (data.COOKIE_SECURE !== true) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["COOKIE_SECURE"],
          message: "COOKIE_SECURE must be true outside development/test",
        });
      }
      if (!data.DATABASE_URL.includes("sslmode=verify-full")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["DATABASE_URL"],
          message: "DATABASE_URL must contain sslmode=verify-full in production",
        });
      }
      if (!data.S3_ENDPOINT.startsWith("https://")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["S3_ENDPOINT"],
          message: "S3_ENDPOINT must use https:// in production",
        });
      }
      if (data.VENDOR_AI_BASE_URL && !data.VENDOR_AI_BASE_URL.startsWith("https://")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["VENDOR_AI_BASE_URL"],
          message: "VENDOR_AI_BASE_URL must use https:// in production",
        });
      }
      for (const [name, placeholder] of Object.entries(EXAMPLE_PLACEHOLDERS)) {
        const current = data[name as keyof typeof data];
        if (typeof current === "string" && current === placeholder) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [name],
            message: `${name} must not equal the .env.example placeholder`,
          });
        }
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export class ConfigError extends Error {
  readonly variableNames: string[];

  constructor(message: string, variableNames: string[] = []) {
    super(message);
    this.name = "ConfigError";
    this.variableNames = variableNames;
  }
}

/** Parse and validate env. Never include secret values in thrown messages. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Readonly<Env> {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const names = [
      ...new Set(
        parsed.error.issues.map((i) => String(i.path[0] ?? "CONFIG")).filter(Boolean),
      ),
    ];
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".") || "CONFIG"}: ${i.message}`)
      .join("; ");
    throw new ConfigError(`Invalid configuration: ${details}`, names);
  }
  return Object.freeze(parsed.data);
}

let cached: Readonly<Env> | undefined;

/** Typed, frozen config singleton for server code. */
export function getEnv(): Readonly<Env> {
  if (!cached) {
    cached = loadEnv();
  }
  return cached;
}

/** Test-only: reset cached config. */
export function resetEnvCache(): void {
  cached = undefined;
}

/**
 * Opt-in Case RLS (ADR-005). Read live from process.env so tests can toggle
 * without resetting the env cache.
 */
export function isRlsEnabled(): boolean {
  return process.env.RLS_ENABLED === "true";
}

/** Keys declared by the Zod schema — used by sync tests. */
export const ENV_SCHEMA_KEYS = [
  "NODE_ENV",
  "PORT",
  "LOG_LEVEL",
  "APP_ORIGIN",
  "POSTGRES_PASSWORD",
  "SF_APP_PASSWORD",
  "SF_MIGRATOR_PASSWORD",
  "DATABASE_URL",
  "DATABASE_MIGRATOR_URL",
  "FIELD_ENCRYPTION_KEYRING",
  "FIELD_ENCRYPTION_KEY_VERSION",
  "MFA_ISSUER",
  "MFA_SECRET_KEY_VERSION",
  "STAFF_IDLE_TIMEOUT_MIN",
  "PATIENT_IDLE_TIMEOUT_MIN",
  "AUDIT_SEARCH_HMAC_KEY",
  "RETENTION_POLICY_PATH",
  "VENDOR_AI_ENABLED",
  "VENDOR_AI_ADAPTER",
  "VENDOR_AI_BASE_URL",
  "VENDOR_AI_API_KEY",
  "VENDOR_AI_BAA_REFERENCE",
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "COOKIE_SECURE",
  "TRUST_PROXY",
  "RLS_ENABLED",
] as const;

export function readEnvExampleKeys(examplePath = path.join(process.cwd(), ".env.example")): string[] {
  const resolved = path.resolve(examplePath);
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- resolved path under caller control for fixtures
  const text = fs.readFileSync(resolved, "utf8");
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("=")[0]?.trim())
    .filter((k): k is string => Boolean(k));
}
