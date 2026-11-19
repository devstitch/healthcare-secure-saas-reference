import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

describe("CI runs the Playwright suite (frontend review follow-up: e2e was silently skipped)", () => {
  it("CI-WEB-T1 the web component suite runs in CI (F-26)", () => {
    const ci = fs.readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8");
    expect(ci).toMatch(/npm run test:web/);
    const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts["test:web"]).toMatch(/vitest run --project web/);
  });

  it("CI-E2E-T1 the e2e step always runs Playwright and fails when no specs exist", () => {
    const ci = fs.readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8");
    const start = ci.indexOf("- name: Playwright e2e");
    expect(start).toBeGreaterThan(-1);
    const step = ci.slice(start, ci.indexOf("\n      - name:", start + 10));
    expect(step).toMatch(/npm run test:e2e/);
    expect(step).not.toMatch(/compgen|skipping/); // no "skip if no specs" escape hatch
    expect(step).toMatch(/exit 1/);
  });

  it("CI-E2E-T2 e2e runs serially with per-client limiter buckets (F-05)", () => {
    const cfg = fs.readFileSync(path.join(root, "playwright.config.ts"), "utf8");
    expect(cfg).toMatch(/workers:\s*1/);
    expect(cfg).toMatch(/fullyParallel:\s*false/);
    expect(cfg).toMatch(/TRUST_PROXY:\s*"true"/);
    const helper = fs.readFileSync(path.join(root, "tests/e2e/helpers/auth.ts"), "utf8");
    expect(helper).toMatch(/"X-Forwarded-For": nextClientIp\(\)/);
    expect(helper).not.toMatch(/Origin: page\.url\(\)/);
    const specs = fs.readdirSync(path.join(root, "tests/e2e")).filter((f) => f.endsWith(".spec.ts"));
    for (const f of specs) {
      // Pages read on the server (F-02): a mocked /api/me cannot sign a user in.
      expect(fs.readFileSync(path.join(root, "tests/e2e", f), "utf8"), f).not.toMatch(/route\("\*\*\/api\/me"/);
    }
  });
});
