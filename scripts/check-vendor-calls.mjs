/**
 * Static check (HC-30 / J28-T7): no fetch/undici/axios outside vendors + storage.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = path.join(process.cwd(), "src", "server");
const ALLOW = new Set([
  path.join(ROOT, "vendors"),
  path.join(ROOT, "storage"),
]);

const FORBIDDEN = /\b(fetch|undici|axios)\b/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|js|mjs)$/.test(name)) out.push(full);
  }
  return out;
}

const files = walk(ROOT);
const offenders = [];
for (const file of files) {
  if ([...ALLOW].some((a) => file.startsWith(a + path.sep) || file.startsWith(a + "/"))) continue;
  const text = readFileSync(file, "utf8");
  // Ignore type-only / comment mentions of fetch in strings about HTTP
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    if (line.trimStart().startsWith("//") || line.trimStart().startsWith("*")) return;
    if (FORBIDDEN.test(line) && /import|from|require|\bfetch\s*\(/.test(line)) {
      offenders.push(`${path.relative(process.cwd(), file)}:${i + 1}`);
    }
  });
}

if (offenders.length) {
  console.error("Vendor-call static check failed:\n" + offenders.join("\n"));
  process.exit(1);
}
console.log("check-vendor-calls: ok");
