import { describe, expect, it } from "vitest";
import { navItemsForRole } from "@/components/layout/nav-items";

function hrefLabel(items: ReturnType<typeof navItemsForRole>) {
  return items.map(({ href, label }) => ({ href, label }));
}

describe("H6 navigation", () => {
  it("H6-T1 navigation items per role match the spec (3 snapshots)", () => {
    expect(navItemsForRole("CUSTOMER").map((i) => i.label)).toMatchSnapshot("customer-nav");
    expect(navItemsForRole("TEAM").map((i) => i.label)).toMatchSnapshot("team-nav");
    expect(navItemsForRole("ADMIN").map((i) => i.label)).toMatchSnapshot("admin-nav");

    expect(hrefLabel(navItemsForRole("CUSTOMER"))).toEqual([
      { href: "/cases", label: "My cases" },
    ]);
    expect(hrefLabel(navItemsForRole("TEAM"))).toEqual([
      { href: "/review", label: "Assigned cases" },
    ]);
    expect(hrefLabel(navItemsForRole("ADMIN"))).toEqual([
      { href: "/admin/users", label: "Users" },
      { href: "/admin/cases", label: "Cases" },
      { href: "/admin/audit", label: "Audit log" },
    ]);
  });
});
