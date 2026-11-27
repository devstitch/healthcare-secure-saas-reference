import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

const root = path.resolve(__dirname, "../..");

/** H30-T3 companion: static titles never embed seeded PHI. */
describe("H30 static hardening", () => {
  it("H30-T3 companion healthcare page titles contain no seeded PHI", () => {
    const joined = Object.values(HEALTHCARE_PAGE_TITLES).join("\n");
    expect(joined).not.toMatch(/PHI-CANARY|MRN-TEST-|MRN-CANARY-|1990-01-15/i);
    for (const title of Object.values(HEALTHCARE_PAGE_TITLES)) {
      expect(title).toMatch(/SecureFlow/);
    }
  });

  it("H30 middleware sets no-store on PHI workspace prefixes", () => {
    const src = fs.readFileSync(path.join(root, "src/middleware.ts"), "utf8");
    expect(src).toMatch(/Cache-Control["']?\s*,\s*["']no-store["']/);
    for (const prefix of ["/portal", "/desk", "/care", "/privacy", "/admin", "/mfa"]) {
      expect(src).toContain(prefix);
    }
  });
});
