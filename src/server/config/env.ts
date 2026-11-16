import "server-only";

import { z } from "zod";
import fs from "node:fs";
import path from "node:path";

/** Placeholder values from .env.example — rejected outside development/test. */
const EXAMPLE_PLACEHOLDERS = {
  FIELD_ENCRYPTION_KEY: "REPLACE_WITH_32_BYTE_BASE64_KEY",
  S3_ACCESS_KEY_ID: "change-me-access-key",
  S3_SECRET_ACCESS_KEY: "change-me-secret-key",
  POSTGRES_PASSWORD: "change-me-postgres",
  SF_APP_PASSWORD: "change-me-app",
  SF_MIGRATOR_PASSWORD: "change-me-migrator",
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
  // Canonical form is scheme+host+port only (no trailing slash beyond origin).
  if (value.endsWith("/") && url.pathname === "/") {
    // http://localhost:3000/ — treat trailing slash as a path-ish form; reject.
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "APP_ORIGIN must not include a path" });
  }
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
    FIELD_ENCRYPTION_KEY: z.string().min(1),
    FIELD_ENCRYPTION_KEY_VERSION: z.string().regex(/^v\d+$/),
    S3_ENDPOINT: z.string().url(),
    S3_BUCKET: z.string().min(1),
    S3_ACCESS_KEY_ID: z.string().min(1),
    S3_SECRET_ACCESS_KEY: z.string().min(1),
    COOKIE_SECURE: z
      .enum(["true", "false"])
      .transform((v) => v === "true"),
    /** When true, trust the first X-Forwarded-For hop for client IP (platform ingress only). */
    TRUST_PROXY: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    /** Opt-in Case RLS session vars (ADR-005). Default off. */
    RLS_ENABLED: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
  })
  .superRefine((data, ctx) => {
    // FIELD_ENCRYPTION_KEY must decode to exactly 32 bytes.
    let keyBytes: Buffer;
    try {
      keyBytes = Buffer.from(data.FIELD_ENCRYPTION_KEY, "base64");
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["FIELD_ENCRYPTION_KEY"],
        message: "FIELD_ENCRYPTION_KEY must be valid base64",
      });
      return;
    }
    if (keyBytes.length !== 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["FIELD_ENCRYPTION_KEY"],
        message: "FIELD_ENCRYPTION_KEY must decode to exactly 32 bytes",
      });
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
    // Name variables, never echo submitted values.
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
  "FIELD_ENCRYPTION_KEY",
  "FIELD_ENCRYPTION_KEY_VERSION",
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
  // Intentional: tests pass alternate paths; default is `<cwd>/.env.example`.
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- resolved path under caller control for fixtures
  const text = fs.readFileSync(resolved, "utf8");
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("=")[0]?.trim())
    .filter((k): k is string => Boolean(k));
}
