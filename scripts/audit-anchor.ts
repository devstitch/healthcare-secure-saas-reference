/**
 * Daily audit-chain anchor (J20). Writes { lastId, lastHash, at } outside the DB:
 * - production-like: S3 key audit-anchors/YYYY-MM-DD.json (object lock/versioning in prod)
 * - local/test: .anchors/audit-YYYY-MM-DD.json (gitignored)
 *
 *   npm run audit:anchor
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

async function main() {
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
  });

  try {
    const last = await prisma.auditEvent.findFirst({
      where: { hash: { not: null } },
      orderBy: [{ at: "desc" }, { id: "desc" }],
      select: { id: true, hash: true, at: true },
    });

    const at = new Date().toISOString();
    const payload = {
      lastId: last?.id ?? null,
      lastHash: last?.hash ?? null,
      at,
    };
    const day = at.slice(0, 10);
    const body = Buffer.from(JSON.stringify(payload, null, 2), "utf8");

    const nodeEnv = process.env.NODE_ENV ?? "development";
    if (nodeEnv === "production" && process.env.S3_BUCKET) {
      const { putObject } = await import("../src/server/storage/s3");
      const key = `audit-anchors/${day}.json`;
      await putObject(key, body, "application/json");
      console.log(JSON.stringify({ ...payload, stored: `s3://${process.env.S3_BUCKET}/${key}` }, null, 2));
    } else {
      const dir = path.join(process.cwd(), ".anchors");
      await mkdir(dir, { recursive: true });
      const file = path.join(dir, `audit-${day}.json`);
      await writeFile(file, body);
      console.log(JSON.stringify({ ...payload, stored: file }, null, 2));
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : "audit anchor failed");
  process.exitCode = 1;
});
