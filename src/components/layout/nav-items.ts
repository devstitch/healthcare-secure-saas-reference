import type { SessionRole } from "@/client/session";
import type { LucideIcon } from "lucide-react";
import {
  ClipboardCheck,
  FolderOpen,
  ScrollText,
  Users,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

/** Role-aware nav — UI only; API still enforces access. */
export function navItemsForRole(role: SessionRole): NavItem[] {
  switch (role) {
    case "CUSTOMER":
      return [{ href: "/cases", label: "My cases", icon: FolderOpen }];
    case "TEAM":
      return [{ href: "/review", label: "Assigned cases", icon: ClipboardCheck }];
    case "ADMIN":
      return [
        { href: "/admin/users", label: "Users", icon: Users },
        { href: "/admin/cases", label: "Cases", icon: FolderOpen },
        { href: "/admin/audit", label: "Audit log", icon: ScrollText },
      ];
    default:
      return [];
  }
}

export function workspaceLabelForRole(role: SessionRole): string {
  switch (role) {
    case "CUSTOMER":
      return "Customer workspace";
    case "TEAM":
      return "Team review";
    case "ADMIN":
      return "Admin console";
    default:
      return "Workspace";
  }
}
