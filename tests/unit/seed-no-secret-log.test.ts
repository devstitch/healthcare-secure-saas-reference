import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

describe("Seed never logs the password (CodeQL js/clear-text-logging on main @ c92d936)", () => {
  it("SEED-T1 no console call in prisma/seed.ts interpolates or passes the password", () => {
    const src = fs.readFileSync(path.join(root, "prisma/seed.ts"), "utf8");
    const consoleCalls = src.match(/console\.\w+\([^;]*\);/g) ?? [];
    expect(consoleCalls.length).toBeGreaterThan(0); // not a vacuous pass
    for (const call of consoleCalls) {
      expect(call).not.toMatch(/\$\{\s*password\s*\}|[(,]\s*password\s*[,)]|SEED_PASSWORD\s*\}/);
    }
  });
});
