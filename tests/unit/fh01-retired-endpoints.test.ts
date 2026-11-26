import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listWhereFor } from "@/server/policy";

const root = path.resolve(__dirname, "../..");

/** docs/10 §2: these Week 1 endpoints are retired and must not exist (FE review FH-01). */
const RETIRED_ROUTE_DIRS = [
  "src/app/api/cases",
  "src/app/api/admin/cases",
  "src/app/api/admin/break-glass",
];

describe("FH-01 retired Week 1 case endpoints stay gone", () => {
  it("FH-01-T1 no route file exists under any retired path", () => {
    for (const dir of RETIRED_ROUTE_DIRS) {
      expect(fs.existsSync(path.join(root, dir)), dir).toBe(false);
    }
  });

  it("FH-01-T1b client endpoints omit retired /api/cases and break-glass", () => {
    const src = fs.readFileSync(path.join(root, "src/client/api/endpoints.ts"), "utf8");
    expect(src).not.toMatch(/\/api\/cases/);
    expect(src).not.toMatch(/\/api\/admin\/break-glass/);
    expect(src).not.toMatch(/\/api\/admin\/cases/);
  });

  it("FH-01-T2 the download-url route has no fallback to Week 1 case documents", () => {
    const src = fs.readFileSync(path.join(root, "src/app/api/documents/[id]/download-url/route.ts"), "utf8");
    expect(src).not.toMatch(/services\/documents\.service/);
  });

  it("FH-01-T3 listWhereFor never returns an unscoped (all cases) filter", () => {
    const user = (role: "PATIENT" | "CLINICIAN" | "FRONT_DESK" | "ADMIN" | "PRIVACY_OFFICER") => ({
      id: "00000000-0000-4000-8000-000000000001",
      email: "x@example.test",
      role,
      isActive: true,
    });
    expect(listWhereFor(user("PATIENT") as never)).toEqual({ ownerId: user("PATIENT").id });
    expect(listWhereFor(user("CLINICIAN") as never)).toEqual({ assignedToId: user("CLINICIAN").id });
    for (const role of ["FRONT_DESK", "ADMIN", "PRIVACY_OFFICER"] as const) {
      const where = listWhereFor(user(role) as never);
      expect(where, role).toEqual({ id: "__none__" });
    }
  });
});
