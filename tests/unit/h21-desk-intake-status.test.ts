import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * H21-T4 companion: desk patient query must never select clinical columns.
 */
describe("H21 desk intake status query", () => {
  it("getDeskPatientPage selects intake status only (no clinicalEnc / clinical fields)", () => {
    const file = path.join(process.cwd(), "src/server/queries/desk.ts");
    const src = readFileSync(file, "utf8");
    expect(src).toMatch(/select:\s*\{\s*status:\s*true/);
    expect(src).not.toMatch(/clinicalEnc/);
    expect(src).not.toMatch(/decryptJson/);
    expect(src).not.toMatch(/reasonForVisit/);
    expect(src).not.toMatch(/getIntake\(/);
  });
});
