import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const layoutPath = path.join(root, "src/app/layout.tsx");
const fontsDir = path.join(root, "src/app/fonts");

describe("FH-22 self-hosted fonts", () => {
  it("FH-22-T1 root layout uses next/font/local and never next/font/google", () => {
    const src = fs.readFileSync(layoutPath, "utf8");
    expect(src).toMatch(/from\s+["']next\/font\/local["']/);
    expect(src).not.toMatch(/next\/font\/google/);
    expect(src).not.toMatch(/fonts\.google/);
  });

  it("FH-22-T2 latin woff2 files are present for display, body, and mono", () => {
    const files = fs.readdirSync(fontsDir).filter((f) => f.endsWith(".woff2"));
    expect(files.some((f) => f.includes("familjen-grotesk"))).toBe(true);
    expect(files.some((f) => f.includes("ibm-plex-sans"))).toBe(true);
    expect(files.some((f) => f.includes("jetbrains-mono"))).toBe(true);
    for (const f of files) {
      expect(fs.statSync(path.join(fontsDir, f)).size).toBeGreaterThan(1000);
    }
  });
});
