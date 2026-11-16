import { describe, expect, it } from "vitest";
import { navItemsForRole } from "@/components/layout/nav-items";

describe("H6 navigation", () => {
  it("H6-T1 navigation items per role match the spec (3 snapshots)", () => {
    expect(navItemsForRole("CUSTOMER").map((i) => i.label)).toMatchSnapshot("customer-nav");
    expect(navItemsForRole("TEAM").map((i) => i.label)).toMatchSnapshot("team-nav");
    expect(navItemsForRole("ADMIN").map((i) => i.label)).toMatchSnapshot("admin-nav");

    expect(navItemsForRole("CUSTOMER")).toEqual([{ href: "/cases", label: "My cases" }]);
    expect(navItemsForRole("TEAM")).toEqual([{ href: "/review", label: "Assigned cases" }]);
    expect(navItemsForRole("ADMIN")).toEqual([
      { href: "/admin/users", label: "Users" },
      { href: "/admin/cases", label: "Cases" },
      { href: "/admin/audit", label: "Audit log" },
    ]);
  });
});
