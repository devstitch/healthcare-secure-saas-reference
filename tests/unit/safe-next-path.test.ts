import { describe, expect, it } from "vitest";
import { loginRedirectUrl, safeNextPath } from "@/shared/security/safe-next-path";

describe("safeNextPath (F-21)", () => {
  it("accepts allowlisted healthcare app paths", () => {
    expect(safeNextPath("/portal")).toBe("/portal");
    expect(safeNextPath("/care")).toBe("/care");
    expect(safeNextPath("/desk")).toBe("/desk");
    expect(safeNextPath("/privacy")).toBe("/privacy");
    expect(safeNextPath("/mfa")).toBe("/mfa");
    expect(safeNextPath("/admin/users")).toBe("/admin/users");
    expect(safeNextPath("/admin/audit")).toBe("/admin/audit");
    expect(safeNextPath("/admin/care-team")).toBe("/admin/care-team");
    expect(safeNextPath("/care/patients/4f1c0000-0000-4000-8000-000000000001")).toBe(
      "/care/patients/4f1c0000-0000-4000-8000-000000000001",
    );
  });

  it("rejects open-redirect tricks and retired case paths", () => {
    expect(safeNextPath("/\\example.org")).toBeNull();
    expect(safeNextPath("/%5Cexample.org")).toBeNull();
    expect(safeNextPath("/%5cexample.org")).toBeNull();
    expect(safeNextPath("/\\/x")).toBeNull();
    expect(safeNextPath("//example.org")).toBeNull();
    expect(safeNextPath("https://example.org")).toBeNull();
    expect(safeNextPath("http://example.org")).toBeNull();
    expect(safeNextPath("/login")).toBeNull();
    expect(safeNextPath("/")).toBeNull();
    expect(safeNextPath("/cases")).toBeNull();
    expect(safeNextPath("/review")).toBeNull();
    expect(safeNextPath("/admin/cases")).toBeNull();
    expect(safeNextPath("/portal/../admin")).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
  });

  it("loginRedirectUrl encodes next safely", () => {
    expect(loginRedirectUrl({ expired: true })).toBe("/login?expired=1");
    expect(loginRedirectUrl({ expired: true, next: "/portal" })).toBe(
      "/login?expired=1&next=%2Fportal",
    );
    expect(loginRedirectUrl({ next: "/\\evil" })).toBe("/login");
  });
});
