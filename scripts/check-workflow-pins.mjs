#!/usr/bin/env node
/**
 * J15-T2: every third-party `uses:` must reference a 40-char commit SHA.
 * J15-T3: default workflow permissions must be read-only (contents: read).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), ".github", "workflows");
const SHA = /^[0-9a-f]{40}$/i;

function listYaml(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) listYaml(p, out);
    else if (/\.ya?ml$/i.test(name)) out.push(p);
  }
  return out;
}

const files = listYaml(root);
let failed = false;

for (const file of files) {
  const text = readFileSync(file, "utf8");
  const rel = file.replace(process.cwd() + "\\", "").replace(process.cwd() + "/", "");

  // Default permissions: contents: read at workflow level
  if (!/^\s*permissions:\s*$/m.test(text) && !/^\s*permissions:\s*\{[^}]*contents:\s*read/m.test(text)) {
    // allow block form
    const block = text.match(/^permissions:\n((?:[ \t]+.+\n)+)/m);
    if (!block || !/contents:\s*read/.test(block[1])) {
      console.error(`${rel}: missing default permissions contents: read`);
      failed = true;
    }
  } else {
    const block = text.match(/^permissions:\n((?:[ \t]+.+\n)+)/m);
    if (block && !/contents:\s*read/.test(block[1])) {
      console.error(`${rel}: default permissions must include contents: read`);
      failed = true;
    }
  }

  const uses = [...text.matchAll(/^\s*-\s*uses:\s*([^\s#]+)/gm)];
  for (const m of uses) {
    const ref = m[1];
    if (ref.startsWith("./") || ref.startsWith(".\\")) continue; // local
    const at = ref.lastIndexOf("@");
    if (at < 0) {
      console.error(`${rel}: unpinned uses: ${ref}`);
      failed = true;
      continue;
    }
    const pin = ref.slice(at + 1);
    if (!SHA.test(pin)) {
      console.error(`${rel}: uses not SHA-pinned: ${ref}`);
      failed = true;
    }
  }
}

if (failed) {
  process.exit(1);
}
console.log(`ok: ${files.length} workflow(s) SHA-pinned with read-only default permissions`);
