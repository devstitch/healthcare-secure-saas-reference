import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);

const root = path.resolve(__dirname, "../..");
const checkBundle = path.join(root, "scripts", "check-bundle.mjs");
const cleanJ1 = path.join(root, "scripts", "clean-j1-fixtures.mjs");
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const staticDir = path.join(root, ".next", "static");

/** Same production-safe overrides as scripts/build-local.mjs. */
const buildEnv = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: "1",
  COOKIE_SECURE: "true",
  POSTGRES_PASSWORD: process.env.POSTGRES_PASSWORD ?? "local-build-postgres",
  SF_APP_PASSWORD: process.env.SF_APP_PASSWORD ?? "local-build-app",
  SF_MIGRATOR_PASSWORD: process.env.SF_MIGRATOR_PASSWORD ?? "local-build-migrator",
  S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID ?? "local-build-access",
  S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY ?? "local-build-secret-min16",
  S3_ENDPOINT: process.env.S3_ENDPOINT ?? "https://127.0.0.1:9000",
  S3_BUCKET: process.env.S3_BUCKET ?? "secureflow-documents",
  DATABASE_URL:
    "postgresql://sf_app:local-build-app@127.0.0.1:5432/secureflow?sslmode=verify-full",
  DATABASE_MIGRATOR_URL:
    "postgresql://sf_migrator:local-build-migrator@127.0.0.1:5432/secureflow?sslmode=verify-full",
  FIELD_ENCRYPTION_KEY: "BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=",
  FIELD_ENCRYPTION_KEY_VERSION: "v1",
  FIELD_ENCRYPTION_KEYRING: '{"v1":"BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc="}',
  MFA_ISSUER: "SecureFlow",
  MFA_SECRET_KEY_VERSION: "v1",
  AUDIT_SEARCH_HMAC_KEY: "CAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAg=",
};

async function ensureProdStatic(): Promise<void> {
  if (fs.existsSync(staticDir)) return;

  await execFileAsync(process.execPath, [cleanJ1], { cwd: root, encoding: "utf8" });
  // Async so Vitest's worker RPC stays alive during a long `next build`.
  await execFileAsync(process.execPath, [nextBin, "build"], {
    cwd: root,
    encoding: "utf8",
    env: buildEnv,
    timeout: 300_000,
    maxBuffer: 10 * 1024 * 1024,
  });
  expect(fs.existsSync(staticDir), ".next/static missing after next build").toBe(true);
}

describe("H14 production bundle (AC-17)", () => {
  it(
    "H14-T6 check-bundle passes on the production build (AC-17)",
    async () => {
      await ensureProdStatic();
      const output = execFileSync(process.execPath, [checkBundle, staticDir], {
        cwd: root,
        encoding: "utf8",
      });
      expect(output).toMatch(/check:bundle ok/);
    },
    360_000,
  );
});
