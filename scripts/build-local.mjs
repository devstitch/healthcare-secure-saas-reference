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
  S3_SECRET_ACCESS_KEY: "local-build-secret",
  DATABASE_URL: "postgresql://sf_app:local-build-app@localhost:5432/secureflow",
  DATABASE_MIGRATOR_URL:
    "postgresql://sf_migrator:local-build-migrator@localhost:5432/secureflow",
};

const child = spawn("npx", ["next", "build"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, ...overrides },
});

child.on("exit", (code) => {
  process.exit(code ?? 1);
});
