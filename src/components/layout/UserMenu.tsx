"use client";

import { LogOut } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AuthTransitionOverlay } from "@/components/auth/AuthTransitionOverlay";
import { homeForRole } from "@/client/session";
import { navItemsForRole } from "@/components/layout/nav-items";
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

function initialsFromEmail(email: string | undefined): string {
  if (!email) return "?";
  const local = email.split("@")[0] ?? email;
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return local.slice(0, 2).toUpperCase();
}

/** Display label from email local-part — no displayName field in the contract. */
function labelFromEmail(email: string | undefined): string {
  if (!email) return "Account";
  const local = email.split("@")[0] ?? email;
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function UserMenu() {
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
  const displayName = labelFromEmail(user.email);
  const dashboardHref = homeForRole(user.role);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Account menu">
        <Avatar>
          <AvatarFallback>{initialsFromEmail(user.email)}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-0">
        <div className="px-3.5 py-3.5" role="presentation">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarFallback className="text-[0.8125rem]">
                {initialsFromEmail(user.email)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[var(--sf-ink)]">{displayName}</p>
              <p className="truncate text-xs text-[var(--sf-muted)]" title={user.email}>
                {user.email}
              </p>
            </div>
          </div>

          <div
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--sf-surface)] px-2.5 py-1 text-[0.6875rem] font-medium uppercase tracking-wide text-[var(--sf-ink)] [font-family:var(--font-home-mono),ui-monospace,monospace]"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />
            {user.role}
          </div>
        </div>

        <div className="p-1.5 pt-0" role="group" aria-label="Workspace">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            const label = item.href === dashboardHref ? "Dashboard" : item.label;
            return (
              <DropdownMenuLink
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn("gap-2.5 text-[var(--sf-ink)]", active && "font-medium text-[var(--sf-blue)]")}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {label}
              </DropdownMenuLink>
            );
          })}
          <DropdownMenuItem
            className="gap-2.5 text-[var(--sf-muted)] hover:text-[var(--sf-blue)]"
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
