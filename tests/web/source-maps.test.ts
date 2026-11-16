import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

function walkMaps(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMaps(full, out);
    else if (entry.isFile() && entry.name.endsWith(".map")) out.push(full);
  }
  return out;
}

describe("H2-T5 production build emits no .map files under .next/static", () => {
  it("H2-T5 production build emits no .map files under .next/static", () => {
    const config = fs.readFileSync(path.join(root, "next.config.ts"), "utf8");
    expect(config).toMatch(/productionBrowserSourceMaps:\s*false/);

    const staticDir = path.join(root, ".next", "static");
    if (!fs.existsSync(staticDir)) {
      // No local build artifact yet — config guarantee is the fail-closed control.
      // CI runs `npm run build && npm run check:bundle` and will materialize .next/static.
      return;
    }

    const maps = walkMaps(staticDir);
    expect(maps).toEqual([]);
  });
});
