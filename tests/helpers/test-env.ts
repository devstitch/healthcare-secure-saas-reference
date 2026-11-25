/** Shared test environment defaults (synthetic only). */
export function applyTestEnv(): void {
  const key = Buffer.alloc(32, 7).toString("base64");
  const keyring = JSON.stringify({ v1: key });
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
    FIELD_ENCRYPTION_KEYRING: keyring,
    FIELD_ENCRYPTION_KEY_VERSION: "v1",
    MFA_ISSUER: "SecureFlow-Test",
    MFA_SECRET_KEY_VERSION: "v1",
    STAFF_IDLE_TIMEOUT_MIN: "15",
    PATIENT_IDLE_TIMEOUT_MIN: "30",
    AUDIT_SEARCH_HMAC_KEY: key,
    RETENTION_POLICY_PATH: "config/retention-policy.json",
    VENDOR_AI_ENABLED: "false",
    VENDOR_AI_ADAPTER: "mock",
    VENDOR_AI_BASE_URL: "",
    VENDOR_AI_API_KEY: "",
    VENDOR_AI_BAA_REFERENCE: "",
    S3_ENDPOINT: "http://127.0.0.1:9002",
    S3_BUCKET: "secureflow-documents-test",
    S3_ACCESS_KEY_ID: "test-access-key",
    S3_SECRET_ACCESS_KEY: "test-secret-key-min16",
    COOKIE_SECURE: "false",
    TRUST_PROXY: "false",
    RLS_ENABLED: "false",
  };
  // Always pin DB/S3 test endpoints so a host .env (port 5432) cannot poison integration tests.
  const force = new Set([
    "DATABASE_URL",
    "DATABASE_MIGRATOR_URL",
    "S3_ENDPOINT",
    "S3_BUCKET",
    "S3_ACCESS_KEY_ID",
    "S3_SECRET_ACCESS_KEY",
    "SF_APP_PASSWORD",
    "SF_MIGRATOR_PASSWORD",
    "POSTGRES_PASSWORD",
    "FIELD_ENCRYPTION_KEYRING",
    "FIELD_ENCRYPTION_KEY_VERSION",
    "AUDIT_SEARCH_HMAC_KEY",
  ]);
  for (const [k, v] of Object.entries(defaults)) {
    if (force.has(k) || !process.env[k]) process.env[k] = v;
  }
}
