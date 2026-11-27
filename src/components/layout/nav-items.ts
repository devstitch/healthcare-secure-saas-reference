import type { SessionRole } from "@/client/session";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  CalendarDays,
  ClipboardCheck,
  FileText,
  HeartPulse,
  History,
  ScrollText,
  Shield,
  UserRound,
  Users,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

/** True only for the longest matching href (avoids `/desk` staying active on `/desk/schedule`). */
export function isNavItemActive(pathname: string, item: NavItem, items: NavItem[]): boolean {
  const matches = items.filter(
    (candidate) => pathname === candidate.href || pathname.startsWith(`${candidate.href}/`),
  );
  if (matches.length === 0) return false;
  const best = matches.reduce((a, b) => (a.href.length >= b.href.length ? a : b));
  return best.href === item.href;
}

/**
 * Role-aware nav — UI only; API still enforces access.
 * Labels from H16 / docs/healthcare/04: My care, Front desk, My patients,
 * Administration, Privacy.
 */
export function navItemsForRole(role: SessionRole): NavItem[] {
  switch (role) {
    case "PATIENT":
      return [
        { href: "/portal", label: "My care", icon: HeartPulse },
        { href: "/portal/profile", label: "Profile", icon: UserRound },
        { href: "/portal/appointments", label: "Appointments", icon: CalendarDays },
        { href: "/portal/documents", label: "Documents", icon: FileText },
        { href: "/portal/access-report", label: "Access report", icon: History },
      ];
    case "CLINICIAN":
      return [
        { href: "/care/patients", label: "My patients", icon: ClipboardCheck },
        { href: "/care/emergency-access", label: "Emergency access", icon: AlertTriangle },
      ];
    case "ADMIN":
      return [
        { href: "/admin/users", label: "Users", icon: Users },
        { href: "/admin/care-team", label: "Care team", icon: ClipboardCheck },
        { href: "/admin/audit", label: "Security events", icon: ScrollText },
      ];
    case "FRONT_DESK":
      return [
        { href: "/desk", label: "Front desk", icon: Users },
        { href: "/desk/patients", label: "Patients", icon: UserRound },
        { href: "/desk/schedule", label: "Schedule", icon: CalendarDays },
      ];
    case "PRIVACY_OFFICER":
      return [
        { href: "/privacy", label: "Privacy", icon: Shield },
        { href: "/privacy/audit", label: "Audit explorer", icon: ScrollText },
        { href: "/privacy/emergency-access", label: "Emergency review", icon: AlertTriangle },
      ];
    default:
      return [];
  }
}

export function workspaceLabelForRole(role: SessionRole): string {
  switch (role) {
    case "PATIENT":
      return "My care";
    case "CLINICIAN":
      return "My patients";
    case "ADMIN":
      return "Administration";
    case "FRONT_DESK":
      return "Front desk";
    case "PRIVACY_OFFICER":
      return "Privacy";
    default:
      return "Workspace";
  }
}
