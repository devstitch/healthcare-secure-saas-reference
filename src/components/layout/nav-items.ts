import type { SessionRole } from "@/client/session";
import type { LucideIcon } from "lucide-react";
import {
  ClipboardCheck,
  HeartPulse,
  ScrollText,
  Shield,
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
      return [{ href: "/portal", label: "My care", icon: HeartPulse }];
    case "CLINICIAN":
      return [{ href: "/care", label: "My patients", icon: ClipboardCheck }];
    case "ADMIN":
      return [
        { href: "/admin/users", label: "Users", icon: Users },
        { href: "/admin/audit", label: "Audit log", icon: ScrollText },
      ];
    case "FRONT_DESK":
      return [{ href: "/desk", label: "Front desk", icon: Users }];
    case "PRIVACY_OFFICER":
      return [{ href: "/privacy", label: "Privacy", icon: Shield }];
    default:
      return [];
  }
}

export function workspaceLabelForRole(role: SessionRole): string {
  switch (role) {
    case "PATIENT":
      return "Patient portal";
    case "CLINICIAN":
      return "Clinician workspace";
    case "ADMIN":
      return "Administration";
    case "FRONT_DESK":
      return "Front desk";
    case "PRIVACY_OFFICER":
      return "Privacy office";
    default:
      return "Workspace";
  }
}
