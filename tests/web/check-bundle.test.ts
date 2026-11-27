import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const checkBundle = path.join(root, "scripts", "check-bundle.mjs");

function runCheckBundle(dir: string): { ok: boolean; output: string } {
  try {
    const output = execFileSync(process.execPath, [checkBundle, dir], {
      cwd: root,
      encoding: "utf8",
    });
    return { ok: true, output };
  } catch (error) {
    const err = error as { stdout?: string; stderr?: string };
    return { ok: false, output: `${err.stdout ?? ""}${err.stderr ?? ""}` };
  }
}

describe("H2 check-bundle (AC-17)", () => {
  it("H2-T2 check-bundle passes on a clean build", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sf-h2-clean-"));
    try {
      // Clean client chunk fixture (no secrets) — mirrors a safe .next/static tree.
      fs.writeFileSync(
        path.join(dir, "chunk.js"),
        `"use strict";export default function App(){return null}`,
        "utf8",
      );
      const result = runCheckBundle(dir);
      expect(result.ok).toBe(true);
      expect(result.output).toMatch(/check:bundle ok/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("H2-T3 check-bundle fails when a fixture file containing AKIA… is placed in a temp static dir", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sf-h2-akia-"));
    try {
      fs.writeFileSync(
        path.join(dir, "leaky.js"),
        `const k = "AKIAABCDEFGHIJKLMNOP";`,
        "utf8",
      );
      const result = runCheckBundle(dir);
      expect(result.ok).toBe(false);
      expect(result.output).toMatch(/AKIA|AWS_ACCESS_KEY/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("H2-T4 check-bundle fails on a non-public env name (e.g. DATABASE_URL) in a fixture", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sf-h2-dburl-"));
    try {
      fs.writeFileSync(
        path.join(dir, "leaky.js"),
        `export const x = process.env.DATABASE_URL;`,
        "utf8",
      );
      const result = runCheckBundle(dir);
      expect(result.ok).toBe(false);
      expect(result.output).toMatch(/DATABASE_URL|NON_PUBLIC_PROCESS_ENV/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("H30 check-bundle fails on healthcare canaries and vendor key names in a fixture", () => {
    const cases = [
      { name: "mrn", src: `const x = "MRN-TEST-000001";`, expect: /MRN-TEST-/ },
      { name: "phi", src: `const n = "PHI-CANARY-NAME";`, expect: /PHI-CANARY/ },
      {
        name: "insurance",
        src: `const body = { insuranceMemberId: "TEST-INS-0001" };`,
        expect: /insuranceMemberId_literal/,
      },
      {
        name: "vendor",
        src: `export const k = process.env.OPENAI_API_KEY;`,
        expect: /OPENAI_API_KEY|NON_PUBLIC_PROCESS_ENV/,
      },
    ];
    for (const c of cases) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), `sf-h30-${c.name}-`));
      try {
        fs.writeFileSync(path.join(dir, "leaky.js"), c.src, "utf8");
        const result = runCheckBundle(dir);
        expect(result.ok, c.name).toBe(false);
        expect(result.output, c.name).toMatch(c.expect);
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });
});
