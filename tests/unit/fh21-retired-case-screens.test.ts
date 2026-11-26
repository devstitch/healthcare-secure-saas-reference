import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

/** FH-21: Week 1 case UI routes must not exist (API already retired in FH-01). */
const RETIRED_UI_DIRS = [
  "src/app/(customer)/cases",
  "src/app/(patient)/cases",
  "src/app/(team)/review",
  "src/app/(clinician)/review",
  "src/app/(admin)/admin/cases",
  "src/components/cases",
];

const RETIRED_UI_FILES = [
  "src/components/admin/AdminCasesPanel.tsx",
  "src/components/admin/AssignCaseDialog.tsx",
  "src/components/admin/BreakGlassDialog.tsx",
  "src/components/admin/BreakGlassBanner.tsx",
  "src/components/admin/AdminCaseDetailClient.tsx",
  "src/components/admin/ReopenCaseDialog.tsx",
  "src/client/api/upload.ts",
];

describe("FH-21 retired Week 1 case screens stay gone", () => {
  it("FH-21-T1 no page tree under retired case routes", () => {
    for (const dir of RETIRED_UI_DIRS) {
      expect(fs.existsSync(path.join(root, dir)), dir).toBe(false);
    }
  });

  it("FH-21-T1b Week 1 case components and client upload helper stay gone", () => {
    for (const file of RETIRED_UI_FILES) {
      expect(fs.existsSync(path.join(root, file)), file).toBe(false);
    }
  });

  it("FH-21-T2 healthcare shell stubs exist for patient/clinician homes", () => {
    expect(fs.existsSync(path.join(root, "src/app/(patient)/portal/page.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(root, "src/app/(clinician)/care/page.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(root, "src/app/(public)/mfa/page.tsx"))).toBe(true);
  });
});
