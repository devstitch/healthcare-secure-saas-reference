#!/usr/bin/env node
/**
 * Fail CI on high/critical advisories except an explicit allowlist of known
 * blockers that need Next 16 / Zod 4 (breaking). AC-20 plants must NOT be
 * allowlisted — e.g. a pinned vulnerable lodash must still fail this check.
 */
import { readFileSync } from "node:fs";

const ALLOW = new Set([
  // Zod 3.x → needs Zod 4 (breaking)
  "GHSA-mrhx-c7xc-m3w5",
  // PostCSS via Next 15 — fixed in Next 16 (breaking)
  "GHSA-qx2v-qp2m-jg93",
  "GHSA-6g55-p6wh-862q",
  "GHSA-fxqj-rqcc-2cmp",
  "GHSA-r28c-9q8g-f849",
  // Prisma 6 transitive deepmerge-ts — fixed in Prisma major
  "GHSA-ggr8-5vv4-36mx",
]);

const path = process.argv[2] ?? "audit.json";
const report = JSON.parse(readFileSync(path, "utf8"));
const vulns = report.vulnerabilities ?? {};
const bad = [];

for (const [name, v] of Object.entries(vulns)) {
  if (v.severity !== "high" && v.severity !== "critical") continue;
  const via = Array.isArray(v.via) ? v.via : [];
  const ids = via
    .map((x) => (typeof x === "string" ? null : x.url || x.source || x.ghsa || null))
    .filter(Boolean)
    .map((u) => {
      const m = String(u).match(/GHSA-[\w-]+/);
      return m ? m[0] : null;
    })
    .filter(Boolean);
  const sources = via
    .map((x) => (typeof x === "object" && x !== null ? x.source : null))
    .filter((s) => typeof s === "string" && s.startsWith("GHSA-"));
  const allIds = [...new Set([...ids, ...sources])];
  if (allIds.length === 0) {
    // Transitive node pointing at another package name
    if (typeof via[0] === "string") continue;
    bad.push({ name, severity: v.severity, reason: "no GHSA id parsed", via });
    continue;
  }
  const unallowed = allIds.filter((id) => !ALLOW.has(id));
  if (unallowed.length) bad.push({ name, severity: v.severity, unallowed });
}

if (bad.length) {
  console.error("npm audit high/critical findings outside allowlist:");
  for (const b of bad) console.error(JSON.stringify(b));
  process.exit(1);
}

console.log(
  `ok: npm audit high/critical within allowlist (${ALLOW.size} GHSA ids)`,
);
