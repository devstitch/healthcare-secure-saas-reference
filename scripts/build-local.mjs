/**
 * Local `next build` helper.
 * `next build` sets NODE_ENV=production, so server env validation rejects
 * .env.example placeholders and COOKIE_SECURE=false. Overrides apply only
 * to this process — .env is not modified.
 */
import { spawn } from "node:child_process";

const overrides = {
  COOKIE_SECURE: "true",
  POSTGRES_PASSWORD: "local-build-postgres",
  SF_APP_PASSWORD: "local-build-app",
  SF_MIGRATOR_PASSWORD: "local-build-migrator",
  S3_ACCESS_KEY_ID: "local-build-access",
  S3_SECRET_ACCESS_KEY: "local-build-secret-min16",
  // Production validators require TLS markers even though nothing connects at build time.
  DATABASE_URL:
    "postgresql://sf_app:local-build-app@127.0.0.1:5432/secureflow?sslmode=verify-full",
  DATABASE_MIGRATOR_URL:
    "postgresql://sf_migrator:local-build-migrator@127.0.0.1:5432/secureflow?sslmode=verify-full",
  S3_ENDPOINT: "https://127.0.0.1:9000",
  S3_BUCKET: "secureflow-documents",
  // Week 2 required secrets (same dummy 32-byte keys as Dockerfile build stage).
  FIELD_ENCRYPTION_KEY: "BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=",
  FIELD_ENCRYPTION_KEY_VERSION: "v1",
  FIELD_ENCRYPTION_KEYRING: '{"v1":"BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc="}',
  MFA_ISSUER: "SecureFlow",
  MFA_SECRET_KEY_VERSION: "v1",
  AUDIT_SEARCH_HMAC_KEY: "CAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAg=",
  // Prod rejects .env.example placeholders; keep AI off for local builds.
  VENDOR_AI_ENABLED: "false",
  VENDOR_AI_ADAPTER: "mock",
  VENDOR_AI_API_KEY: "local-build-vendor-ai-key",
  VENDOR_AI_BAA_REFERENCE: "",
  VENDOR_AI_BASE_URL: "",
};

const child = spawn("npx", ["next", "build"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, ...overrides },
});

child.on("exit", (code) => {
  process.exit(code ?? 1);
});
