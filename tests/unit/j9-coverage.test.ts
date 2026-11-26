import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const providerInstalled = existsSync(path.join(root, "node_modules/@vitest/coverage-v8"));

describe("J9 coverage", () => {
  // Needs @vitest/coverage-v8 (devDependency). Skipped, loudly, until it is installed.
  it.skipIf(!providerInstalled)(
    "J9-T8 coverage summary shows 100% branches for src/server/policy",
    () => {
      const dir = mkdtempSync(path.join(tmpdir(), "j9-cov-"));
      try {
        const res = spawnSync(
          process.execPath,
          [
            path.join(root, "node_modules/vitest/vitest.mjs"),
            "run",
            "--project",
            "unit",
            "tests/unit/j9-policy.test.ts",
            "tests/unit/j19-healthcare-policy.test.ts",
            "tests/unit/appointment-transitions.test.ts",
            "--coverage.enabled",
            `--coverage.reportsDirectory=${dir}`,
            "--coverage.reporter=json-summary",
          ],
          { cwd: root, encoding: "utf8" },
        );
        expect(res.status, res.stdout + res.stderr).toBe(0);

        const summary = JSON.parse(readFileSync(path.join(dir, "coverage-summary.json"), "utf8")) as Record<
          string,
          { branches: { pct: number; total: number } }
        >;
        const files = Object.entries(summary).filter(([k]) => k !== "total");
        expect(files.length).toBeGreaterThanOrEqual(4); // types, can, transitions, allowed-actions
        for (const [file, s] of files) {
          expect({ file, pct: s.branches.pct }).toEqual({ file, pct: 100 });
        }
        expect(summary.total?.branches.pct).toBe(100);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
    120_000,
  );
});
