import { describe, expect, it } from "vitest";
import { navItemsForRole } from "@/components/layout/nav-items";

function hrefLabel(items: ReturnType<typeof navItemsForRole>) {
  return items.map(({ href, label }) => ({ href, label }));
}

describe("H6 navigation", () => {
  it("H6-T1 navigation items per role match the healthcare shell (FH-21)", () => {
    expect(navItemsForRole("PATIENT").map((i) => i.label)).toMatchSnapshot("patient-nav");
    expect(navItemsForRole("CLINICIAN").map((i) => i.label)).toMatchSnapshot("clinician-nav");
    expect(navItemsForRole("ADMIN").map((i) => i.label)).toMatchSnapshot("admin-nav");

    expect(hrefLabel(navItemsForRole("PATIENT"))).toEqual([
      { href: "/portal", label: "My care" },
    ]);
    expect(hrefLabel(navItemsForRole("CLINICIAN"))).toEqual([
      { href: "/care", label: "My patients" },
    ]);
    expect(hrefLabel(navItemsForRole("ADMIN"))).toEqual([
      { href: "/admin/users", label: "Users" },
      { href: "/admin/audit", label: "Audit log" },
    ]);
    expect(hrefLabel(navItemsForRole("FRONT_DESK"))).toEqual([
      { href: "/desk", label: "Front desk" },
    ]);
    expect(hrefLabel(navItemsForRole("PRIVACY_OFFICER"))).toEqual([
      { href: "/privacy", label: "Privacy" },
    ]);
  });
});
