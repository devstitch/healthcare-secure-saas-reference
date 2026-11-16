import "server-only";

import { PrismaClient } from "@prisma/client";
import { getEnv } from "@/server/config/env";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Feature flag — true in tests when exercising RLS session vars. */
export function isRlsEnabled(): boolean {
  return process.env.RLS_ENABLED === "true";
}

/** @deprecated use isRlsEnabled() */
export const RLS_ENABLED = process.env.RLS_ENABLED === "true";

function createClient(): PrismaClient {
  const env = getEnv();
  return new PrismaClient({
    datasources: { db: { url: env.DATABASE_URL } },
    log: env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

/** Singleton Prisma client (safe for Next.js hot reload). Uses sf_app DATABASE_URL. */
export const prisma: PrismaClient = globalForPrisma.prisma ?? createClient();

globalForPrisma.prisma = prisma;

/**
 * Run work inside a transaction with optional RLS session vars (docs/06 §8).
 */
export async function withUserContext<T>(
  user: { id: string; role: string },
  fn: (
    tx: Omit<
      PrismaClient,
      "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends" | "$use"
    >,
  ) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    if (isRlsEnabled()) {
      await tx.$executeRaw`SELECT set_config('app.user_id', ${user.id}, true)`;
      await tx.$executeRaw`SELECT set_config('app.role', ${user.role}, true)`;
    }
    return fn(tx);
  });
}
