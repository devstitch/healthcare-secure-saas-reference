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
    case "PATIENT":
      return [{ href: "/cases", label: "My cases", icon: FolderOpen }];
    case "CLINICIAN":
      return [{ href: "/review", label: "Assigned cases", icon: ClipboardCheck }];
    case "ADMIN":
      return [
        { href: "/admin/users", label: "Users", icon: Users },
        { href: "/admin/cases", label: "Cases", icon: FolderOpen },
        { href: "/admin/audit", label: "Audit log", icon: ScrollText },
      ];
    case "FRONT_DESK":
    case "PRIVACY_OFFICER":
      return [];
    default:
      return [];
  }
}

export function workspaceLabelForRole(role: SessionRole): string {
  switch (role) {
    case "PATIENT":
      return "Customer workspace";
    case "CLINICIAN":
      return "Team review";
    case "ADMIN":
      return "Admin console";
    case "FRONT_DESK":
      return "Front desk";
    case "PRIVACY_OFFICER":
      return "Privacy office";
    default:
      return "Workspace";
  }
}
