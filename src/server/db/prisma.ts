import "server-only";

import { PrismaClient } from "@prisma/client";
import { getEnv } from "@/server/config/env";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const env = getEnv();
  return new PrismaClient({
    datasources: { db: { url: env.DATABASE_URL } },
    log: env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

/** Singleton Prisma client (safe for Next.js hot reload). Uses sf_app DATABASE_URL. */
export const prisma: PrismaClient = globalForPrisma.prisma ?? createClient();

// Always keep the singleton on globalThis in long-lived Node processes (dev/test).
globalForPrisma.prisma = prisma;

/**
 * Run work inside a transaction. RLS session vars are added in J14 when RLS_ENABLED.
 */
export async function withUserContext<T>(
  _user: { id: string; role: string },
  fn: (
    tx: Omit<
      PrismaClient,
      "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends" | "$use"
    >,
  ) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => fn(tx));
}
