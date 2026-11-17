/**
 * Seeded accounts from prisma/seed.ts (faker.seed(42) → Seed-nWJB993RBH1Y!).
 * Override with SEED_PASSWORD when re-seeding with a custom password.
 */
export const SEED_PASSWORD =
  process.env.SEED_PASSWORD ?? "Seed-nWJB993RBH1Y!";

export const SEED_USERS = {
  customerA: "customer.a@example.test",
  customerB: "customer.b@example.test",
  teamT1: "team.t1@example.test",
  teamT2: "team.t2@example.test",
  adminX: "admin.x@example.test",
} as const;
