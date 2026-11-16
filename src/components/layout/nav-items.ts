import type { SessionRole } from "@/client/session";

export type NavItem = {
  href: string;
  label: string;
};

/** Role-aware nav — UI only; API still enforces access. */
export function navItemsForRole(role: SessionRole): NavItem[] {
  switch (role) {
    case "CUSTOMER":
      return [{ href: "/cases", label: "My cases" }];
    case "TEAM":
      return [{ href: "/review", label: "Assigned cases" }];
    case "ADMIN":
      return [
        { href: "/admin/users", label: "Users" },
        { href: "/admin/cases", label: "Cases" },
        { href: "/admin/audit", label: "Audit log" },
      ];
    default:
      return [];
  }
}
