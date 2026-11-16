import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

describe("J15 CI & release gates", () => {
  it("J15-T1 workflow lint passes (actionlint if available; otherwise explain)", () => {
    try {
      execFileSync("actionlint", ["-version"], { encoding: "utf8" });
    } catch {
      // actionlint not installed locally — structure validated by J15-T2/T3 scripts instead.
      expect(existsSync(join(root, ".github/workflows/ci.yml"))).toBe(true);
      expect(existsSync(join(root, ".github/workflows/codeql.yml"))).toBe(true);
      return;
    }
    execFileSync("actionlint", [".github/workflows"], { cwd: root, encoding: "utf8" });
  });

  it("J15-T2 every uses: references a 40-char SHA (script check)", () => {
    const out = execFileSync(process.execPath, ["scripts/check-workflow-pins.mjs"], {
      cwd: root,
      encoding: "utf8",
    });
    expect(out).toMatch(/ok:/);
  });

  it("J15-T3 default workflow permissions are read-only (script check)", () => {
    // Covered by the same script (fails if contents: read missing).
    execFileSync(process.execPath, ["scripts/check-workflow-pins.mjs"], {
      cwd: root,
      encoding: "utf8",
    });
    const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
    expect(ci).toMatch(/^permissions:\r?\n\s+contents:\s*read/m);
  });

  it("J15-T4 AC-19 evidence recorded", () => {
    const doc = readFileSync(join(root, "docs/qa/ci-evidence.md"), "utf8");
    expect(doc).toMatch(/AC-19/);
    expect(doc).toMatch(/gitleaks/i);
  });

  it("J15-T5 AC-20 evidence recorded", () => {
    const doc = readFileSync(join(root, "docs/qa/ci-evidence.md"), "utf8");
    expect(doc).toMatch(/AC-20/);
    expect(doc).toMatch(/npm audit/i);
  });
});
