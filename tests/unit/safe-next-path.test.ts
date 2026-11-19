import { describe, expect, it } from "vitest";
import { loginRedirectUrl, safeNextPath } from "@/shared/security/safe-next-path";

describe("safeNextPath (F-21)", () => {
  it("accepts allowlisted app paths", () => {
    expect(safeNextPath("/cases")).toBe("/cases");
    expect(safeNextPath("/cases/4f1c0000-0000-4000-8000-000000000001")).toBe(
      "/cases/4f1c0000-0000-4000-8000-000000000001",
    );
    expect(safeNextPath("/review")).toBe("/review");
    expect(safeNextPath("/admin/cases")).toBe("/admin/cases");
    expect(safeNextPath("/admin/users")).toBe("/admin/users");
    expect(safeNextPath("/admin/audit")).toBe("/admin/audit");
  });

  it("rejects open-redirect tricks", () => {
    expect(safeNextPath("/\\example.org")).toBeNull();
    expect(safeNextPath("/%5Cexample.org")).toBeNull();
    expect(safeNextPath("/%5cexample.org")).toBeNull();
    expect(safeNextPath("/\\/x")).toBeNull();
    expect(safeNextPath("//example.org")).toBeNull();
    expect(safeNextPath("https://example.org")).toBeNull();
    expect(safeNextPath("http://example.org")).toBeNull();
    expect(safeNextPath("/login")).toBeNull();
    expect(safeNextPath("/")).toBeNull();
    expect(safeNextPath("/cases/../admin")).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
  });

  it("loginRedirectUrl encodes next safely", () => {
    expect(loginRedirectUrl({ expired: true })).toBe("/login?expired=1");
    expect(loginRedirectUrl({ expired: true, next: "/cases/abc" })).toBe(
      "/login?expired=1&next=%2Fcases%2Fabc",
    );
    expect(loginRedirectUrl({ next: "/\\evil" })).toBe("/login");
  });
});
