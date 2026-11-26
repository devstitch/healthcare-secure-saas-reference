import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

/** FH-21: Week 1 case UI routes must not exist (API already retired in FH-01). */
const RETIRED_UI_DIRS = [
  "src/app/(customer)/cases",
  "src/app/(team)/review",
  "src/app/(admin)/admin/cases",
];

describe("FH-21 retired Week 1 case screens stay gone", () => {
  it("FH-21-T1 no page tree under retired case routes", () => {
    for (const dir of RETIRED_UI_DIRS) {
      expect(fs.existsSync(path.join(root, dir)), dir).toBe(false);
    }
  });

  it("FH-21-T2 healthcare shell stubs exist for patient/clinician homes", () => {
    expect(fs.existsSync(path.join(root, "src/app/(customer)/portal/page.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(root, "src/app/(team)/care/page.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(root, "src/app/(public)/mfa/page.tsx"))).toBe(true);
  });
});
