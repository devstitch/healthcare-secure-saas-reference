/**
 * Seeded accounts from prisma/seed.ts.
 * SEED_PASSWORD must be set in the environment (F-07) — no committed default.
 */
function requiredSeedPassword(): string {
  const value = process.env.SEED_PASSWORD;
  if (!value || value.length < 12) {
    throw new Error(
      "SEED_PASSWORD must be set (min 12 chars) for e2e. Export it before running Playwright.",
    );
  }
  return value;
}

export const SEED_PASSWORD = requiredSeedPassword();

export const SEED_USERS = {
  customerA: "customer.a@example.test",
  customerB: "customer.b@example.test",
  teamT1: "team.t1@example.test",
  teamT2: "team.t2@example.test",
  adminX: "admin.x@example.test",
} as const;
