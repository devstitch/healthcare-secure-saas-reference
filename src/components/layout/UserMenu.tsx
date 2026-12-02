"use client";

import { ChevronDown, LogOut } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AuthTransitionOverlay } from "@/components/auth/AuthTransitionOverlay";
import { homeForRole, roleBadgeLabel } from "@/client/session";
import { isNavItemActive, navItemsForRole } from "@/components/layout/nav-items";
import { useSession } from "@/components/providers/SessionProvider";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLink,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

function initialsFromDisplayName(name: string | undefined): string {
  if (!name?.trim()) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase();
}

type Props = {
  /** `header` = avatar + role label + chevron (dashboard navbar). */
  variant?: "icon" | "header";
};

export function UserMenu({ variant = "icon" }: Props) {
  const { user, status, signOut } = useSession();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);

  async function onSignOut() {
    setSigningOut(true);
    try {
      await signOut({ broadcast: true });
    } catch {
      setSigningOut(false);
    }
  }

  // Keep overlay up through status clear + redirect (do not early-return null first).
  if (signingOut) {
    return <AuthTransitionOverlay open variant="signout" />;
  }

  if (status !== "authenticated" || !user) return null;

  const items = navItemsForRole(user.role);
  const displayName = user.displayName || "Account";
  const roleLabel = roleBadgeLabel(user.role);
  const dashboardHref = homeForRole(user.role);
  const initials = initialsFromDisplayName(displayName);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className={cn(
          variant === "header" &&
            "gap-1.5 rounded-full bg-white/70 px-1.5 py-1 ring-1 ring-[#E6EAF2] hover:bg-white sm:pl-1.5 sm:pr-2",
        )}
      >
        {variant === "header" ? (
          <>
            <Avatar className="h-8 w-8 ring-0">
              <AvatarFallback className="bg-[#0B2A4A] text-[0.6875rem] font-semibold text-white">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="hidden max-w-[9rem] truncate text-sm font-medium text-[#0B2A4A] sm:inline">
              {roleLabel}
            </span>
            <ChevronDown className="h-4 w-4 text-[#64748B]" aria-hidden />
          </>
        ) : (
          <Avatar>
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-[16.5rem] overflow-hidden rounded-2xl border border-[#E6EAF2] bg-white p-0 shadow-[0_16px_40px_-20px_rgba(12,20,48,0.45)]"
      >
        <div className="border-b border-[#E6EAF2] px-4 py-3.5" role="presentation">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 ring-0">
              <AvatarFallback className="bg-[#E8F1FF] text-[0.8125rem] font-semibold text-[#0B2A4A]">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#0B2A4A]">{displayName}</p>
            </div>
          </div>

          <div
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#E8F1FF] px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-wide text-[#0B2A4A]"
            data-testid="role-badge"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />
            {roleLabel}
          </div>
        </div>

        <div className="space-y-0.5 p-2" role="group" aria-label="Workspace">
          {items.map((item) => {
            const active = isNavItemActive(pathname, item, items);
            const Icon = item.icon;
            const label = item.href === dashboardHref ? "Dashboard" : item.label;
            return (
              <DropdownMenuLink
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative gap-2.5 rounded-xl px-3 py-2.5 text-[#0B2A4A] hover:bg-[#F3F7FC]",
                  active &&
                    "bg-[#E8F1FF] font-semibold text-[#0C5FFC] shadow-[inset_3px_0_0_0_#0C5FFC] hover:bg-[#E8F1FF]",
                )}
              >
                <Icon
                  className={cn("h-4 w-4 shrink-0", active ? "text-[#0C5FFC]" : "text-[#0B2A4A]")}
                  aria-hidden
                />
                {label}
              </DropdownMenuLink>
            );
          })}
          <DropdownMenuItem
            className="gap-2.5 rounded-xl px-3 py-2.5 text-[#0B2A4A] hover:bg-[#F3F7FC] hover:text-[#0C5FFC]"
            onClick={() => void onSignOut()}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden />
            Sign out
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
