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

/** Week 1 + Week 2 healthcare seed emails (prisma/seed.ts). */
export const SEED_USERS = {
  customerA: "customer.a@example.test",
  customerB: "customer.b@example.test",
  teamT1: "team.t1@example.test",
  teamT2: "team.t2@example.test",
  adminX: "admin.x@example.test",
  ptA: "pt-a@example.test",
  ptB: "pt-b@example.test",
  fd1: "fd-1@example.test",
  cl1: "cl-1@example.test",
  cl2: "cl-2@example.test",
  ad1: "ad-1@example.test",
  po1: "po-1@example.test",
} as const;

/** Staff accounts that must complete MFA after login (FH-01 / FH-17). */
export const WORKFORCE_SEED_EMAILS = new Set<string>([
  SEED_USERS.teamT1,
  SEED_USERS.teamT2,
  SEED_USERS.adminX,
  SEED_USERS.fd1,
  SEED_USERS.cl1,
  SEED_USERS.cl2,
  SEED_USERS.ad1,
  SEED_USERS.po1,
]);
