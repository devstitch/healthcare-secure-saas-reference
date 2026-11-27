import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildCsp } from "@/shared/security/csp";

const root = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

const directive = (csp: string, name: string) =>
  csp.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";

describe("Frontend review F-01 / F-08: CSP builder and public config", () => {
  it("FE-F08-T1 production script-src: nonce + strict-dynamic, no unsafe-eval or unsafe-inline", () => {
    const csp = buildCsp("abc123", { dev: false });
    const script = directive(csp, "script-src");
    expect(script).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(script).not.toMatch(/unsafe-(eval|inline)/);
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(csp, "object-src")).toBe("object-src 'none'");
    expect(directive(csp, "connect-src")).toBe("connect-src 'self'");
  });

  it("FE-F08-T2 'unsafe-eval' only in development", () => {
    expect(directive(buildCsp("n", { dev: true }), "script-src")).toMatch(/'unsafe-eval'$/);
    expect(buildCsp("n", { dev: false })).not.toMatch(/unsafe-eval/);
  });

  it("FE-F01-T1 middleware builds the CSP from src/ (typed), not from scripts/*.mjs, and never reads process.env", () => {
    const mw = read("src/middleware.ts");
    expect(mw).toMatch(/from "@\/shared\/security\/csp"/);
    expect(mw).not.toMatch(/scripts\//);
    expect(mw).not.toMatch(/process\.env/);
    expect(fs.existsSync(path.join(root, "scripts/csp-script-src.mjs"))).toBe(false);
  });

  it("FE-F08-T3 client config reads only literal, documented NEXT_PUBLIC_* vars, never the whole process.env", () => {
    const src = read("src/client/config.ts").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(src).toMatch(/process\.env\.NEXT_PUBLIC_API_URL/);
    // Every read is a literal public var (Next only inlines literal NEXT_PUBLIC_* reads).
    expect(src).not.toMatch(/process\.env(?!\.NEXT_PUBLIC_[A-Z0-9_]+)/);
    const used = [...src.matchAll(/process\.env\.(NEXT_PUBLIC_[A-Z0-9_]+)/g)].map((m) => m[1]!);
    const example = read(".env.example");
    for (const name of new Set(used)) expect(example, name).toMatch(new RegExp(`^# ${name}=`, "m"));
  });
});
