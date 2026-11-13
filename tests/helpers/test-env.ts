/** Shared test environment defaults (synthetic only). */
export function applyTestEnv(): void {
  const key = Buffer.alloc(32, 7).toString("base64");
  const defaults: Record<string, string> = {
    NODE_ENV: "test",
    PORT: "3000",
    LOG_LEVEL: "info",
    APP_ORIGIN: "http://localhost:3000",
    POSTGRES_PASSWORD: "test-postgres",
    SF_APP_PASSWORD: "test-app",
    SF_MIGRATOR_PASSWORD: "test-migrator",
    DATABASE_URL: "postgresql://sf_app:test-app@127.0.0.1:5433/secureflow_test",
    DATABASE_MIGRATOR_URL: "postgresql://sf_migrator:test-migrator@127.0.0.1:5433/secureflow_test",
    FIELD_ENCRYPTION_KEY: key,
    FIELD_ENCRYPTION_KEY_VERSION: "v1",
    S3_ENDPOINT: "http://127.0.0.1:9002",
    S3_BUCKET: "secureflow-documents-test",
    S3_ACCESS_KEY_ID: "test-access-key",
    S3_SECRET_ACCESS_KEY: "test-secret-key-min16",
    COOKIE_SECURE: "false",
    TRUST_PROXY: "false",
  };
  for (const [k, v] of Object.entries(defaults)) {
    if (!process.env[k]) process.env[k] = v;
  }
}
