import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

/**
 * HC-10 / ADR-009: workforce MFA has no bypass. The only MFA endpoints are the documented
 * enrol / verify / challenge (docs/10 §1, docs/healthcare/13 §1); a "skip" route or any other
 * way to mark a session MFA-complete without a verified code must not exist.
 */
describe("HC-10 no MFA bypass", () => {
  it("HC10-T1 only the documented MFA routes exist", () => {
    const dirs = fs
      .readdirSync(path.join(root, "src/app/api/auth/mfa"), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    expect(dirs).toEqual(["challenge", "enroll", "verify"]);
  });

  it("HC10-T2 sessions are marked MFA-complete only in mfa.service (after code verification)", () => {
    const writers = walk(path.join(root, "src"))
      .filter((f) => /mfaCompletedAt:\s*new Date\(/.test(fs.readFileSync(f, "utf8")))
      .map((f) => path.relative(root, f).replace(/\\/g, "/"));
    expect(
      writers.every((f) => f === "src/server/services/mfa.service.ts"),
      writers.join(", "),
    ).toBe(true);
    const svc = fs.readFileSync(path.join(root, "src/server/services/mfa.service.ts"), "utf8");
    expect(svc).not.toMatch(/skipMfa/i);
  });

  it("HC10-T3 no client code or UI offers to skip MFA", () => {
    const hits = walk(path.join(root, "src"))
      .filter((f) => /skipMfa|mfa\/skip|Skip for now/.test(fs.readFileSync(f, "utf8")))
      .map((f) => path.relative(root, f));
    expect(hits).toEqual([]);
  });
});
