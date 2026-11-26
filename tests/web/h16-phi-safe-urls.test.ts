import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

const SCAN_ROOTS = ["src/app", "src/components", "src/client"];

/** href/Link query keys that must never carry PHI (H16-T4 / R22). */
const PHI_QUERY_RE =
  /\b(?:href|to)\s*=\s*\{?[`"'][^`"']*\?(?:[^`"']*(?:name|dob|mrn|search|legalName|dateOfBirth)=)/i;

function walkTsx(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      walkTsx(full, out);
    } else if (/\.(tsx|ts|jsx|js)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe("H16 PHI-safe URLs", () => {
  it("H16-T4 no Link/href in the app builds a URL with name/dob/mrn/search params", () => {
    const files = SCAN_ROOTS.flatMap((rel) => walkTsx(path.join(root, rel)));
    const offenders: string[] = [];

    for (const file of files) {
      const src = fs.readFileSync(file, "utf8");
      if (PHI_QUERY_RE.test(src)) {
        offenders.push(path.relative(root, file));
      }
      // Also catch template strings like `/desk?mrn=${…}` or searchParams.set("mrn"
      if (
        /[`"']\/[^`"']*\?(?:[^`"']*(?:^|[?&])(?:name|dob|mrn|legalName|dateOfBirth)=)/i.test(
          src,
        ) ||
        /searchParams\.set\(\s*["'](?:name|dob|mrn|legalName|dateOfBirth|q)["']/i.test(src)
      ) {
        if (file.includes("h16-phi-safe-urls.test")) continue;
        if (!offenders.includes(path.relative(root, file))) {
          offenders.push(path.relative(root, file));
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
