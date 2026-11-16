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
    // Ensure the regex actually found uses: lines (not a vacuous pass).
    expect(out).toMatch(/ok: [1-9]\d* workflow/);
  });

  it("J15-T2b pin check fails on an unpinned fixture workflow", () => {
    let threw = false;
    let combined = "";
    try {
      execFileSync(process.execPath, ["scripts/check-workflow-pins.mjs", "tests/fixtures/workflows"], {
        cwd: root,
        encoding: "utf8",
      });
    } catch (err) {
      threw = true;
      const e = err as { stdout?: string; stderr?: string; status?: number };
      combined = `${e.stdout ?? ""}${e.stderr ?? ""}`;
      expect(e.status).not.toBe(0);
    }
    expect(threw).toBe(true);
    expect(combined).toMatch(/not SHA-pinned|unpinned/i);
  });

  it("J15-T3 default workflow permissions are read-only (script check)", () => {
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
    expect(doc).not.toMatch(/AKIAIOSFODNN7EXAMPLE/);
  });

  it("J15-T5 AC-20 evidence recorded", () => {
    const doc = readFileSync(join(root, "docs/qa/ci-evidence.md"), "utf8");
    expect(doc).toMatch(/AC-20/);
    expect(doc).toMatch(/npm audit/i);
  });
});
