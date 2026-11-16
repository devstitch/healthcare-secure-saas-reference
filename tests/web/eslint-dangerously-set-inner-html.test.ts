import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("H1-T3 ESLint fails on dangerouslySetInnerHTML", () => {
  it(
    "H1-T3 ESLint fails on dangerouslySetInnerHTML (demonstrate, then remove)",
    () => {
      const fixture = path.join(
        process.cwd(),
        "tests",
        "fixtures",
        "dangerously-set-inner-html.tsx",
      );

      let failed = false;
      let output = "";
      try {
        execFileSync(
          process.execPath,
          [
            path.join(process.cwd(), "node_modules", "eslint", "bin", "eslint.js"),
            "--no-ignore",
            fixture,
          ],
          { encoding: "utf8", cwd: process.cwd() },
        );
      } catch (error) {
        failed = true;
        const err = error as { stdout?: string; stderr?: string };
        output = `${err.stdout ?? ""}${err.stderr ?? ""}`;
      }

      expect(failed).toBe(true);
      expect(output).toMatch(/dangerouslySetInnerHTML/);
    },
    20_000,
  );
});
