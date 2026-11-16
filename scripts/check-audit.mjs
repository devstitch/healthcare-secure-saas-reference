#!/usr/bin/env node
/**
 * Gate npm audit for CI (AC-20).
 *
 * Known stack highs that need breaking upgrades (Next 16 / Zod 4 / etc.) are
 * allowlisted by *package name*. Any other high/critical finding fails —
 * including planted packages like lodash@4.17.20 for AC-20 evidence.
 */
import { readFileSync } from "node:fs";

const ALLOW_PACKAGES = new Set([
  "next",
  "zod",
  "sharp",
  "effect",
  "postcss",
  "prisma",
  "@prisma/config",
  "deepmerge-ts",
]);

const path = process.argv[2] ?? "audit.json";
const report = JSON.parse(readFileSync(path, "utf8"));
const vulns = report.vulnerabilities ?? {};
const bad = [];

for (const [name, v] of Object.entries(vulns)) {
  if (v.severity !== "high" && v.severity !== "critical") continue;
  // Skip pure alias nodes that only point at another package name.
  const via = Array.isArray(v.via) ? v.via : [];
  if (via.length > 0 && via.every((x) => typeof x === "string")) continue;
  if (ALLOW_PACKAGES.has(name)) continue;
  bad.push({ name, severity: v.severity });
}

if (bad.length) {
  console.error("npm audit high/critical findings outside package allowlist:");
  for (const b of bad) console.error(JSON.stringify(b));
  console.error(
    `allowlist: ${[...ALLOW_PACKAGES].sort().join(", ")} (see scripts/check-audit.mjs)`,
  );
  process.exit(1);
}

console.log(
  `ok: npm audit high/critical within package allowlist (${ALLOW_PACKAGES.size} pkgs)`,
);
