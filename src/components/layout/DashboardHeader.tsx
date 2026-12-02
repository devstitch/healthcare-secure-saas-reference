"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Menu } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { homeForRole } from "@/client/session";
import { UserMenu } from "@/components/layout/UserMenu";
import {
  navItemsForRole,
  workspaceLabelForRole,
  type NavItem,
} from "@/components/layout/nav-items";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useSession } from "@/components/providers/SessionProvider";
import { cn } from "@/lib/utils";

type Crumb = { label: string; href?: string };

function formatHeaderDate(d: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

function formatHeaderTime(d: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

function crumbsForPath(pathname: string, items: NavItem[], workspace: string, homeHref: string): Crumb[] {
  // Desk patient slug / register — keep PHI out of the crumb label.
  if (/^\/desk\/patients\/new\/?$/.test(pathname)) {
    return [
      { label: workspace, href: homeHref },
      { label: "Patients", href: "/desk/patients" },
      { label: "Register" },
    ];
  }
  if (/^\/desk\/patients\/[0-9a-f-]{36}\/?$/i.test(pathname)) {
    return [
      { label: workspace, href: homeHref },
      { label: "Patients", href: "/desk/patients" },
      { label: "Patient" },
    ];
  }

  const matches = items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length);
  const active = matches[0];

  if (!active) {
    return [{ label: workspace, href: homeHref }];
  }

  // Workspace home as first crumb when not already on it.
  if (active.href === homeHref || active.label === workspace) {
    return [{ label: active.label }];
  }

  return [{ label: workspace, href: homeHref }, { label: active.label }];
}

type Props = {
  mobileOpen: boolean;
  onOpenMobile: () => void;
  desktopCollapsed: boolean;
  onToggleDesktop: () => void;
};

export function DashboardHeader({
  mobileOpen,
  onOpenMobile,
  desktopCollapsed,
  onToggleDesktop,
}: Props) {
  const { user } = useSession();
  const pathname = usePathname();
  // null until mount — avoids SSR/client Date.now() hydration mismatch
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const crumbs = useMemo(() => {
    if (!user) return [{ label: "Workspace" }];
    const items = navItemsForRole(user.role);
    return crumbsForPath(
      pathname,
      items,
      workspaceLabelForRole(user.role),
      homeForRole(user.role),
    );
  }, [pathname, user]);

  return (
    <header
      className="sticky top-0 z-40 border-b border-[#E6EAF2] bg-[#F7F9FC]/95 backdrop-blur-xl"
      data-testid="dashboard-header"
    >
      {/* Utility bar */}
      <div className="flex h-12 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#0F172A] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC] lg:hidden"
            aria-label="Open sidebar"
            aria-expanded={mobileOpen}
            onClick={onOpenMobile}
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>
          <button
            type="button"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#0F172A] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC] lg:inline-flex"
            aria-label={desktopCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={desktopCollapsed}
            onClick={onToggleDesktop}
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>
          <Link
            href="/"
            className="inline-flex h-9 shrink-0 items-center lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]"
            aria-label="SecureFlow home"
          >
            <BrandLogo size={24} className="rounded" />
          </Link>
        </div>

        <div className="flex min-w-0 items-center gap-3 text-sm text-[#0B2A4A] sm:gap-4">
          <div
            className="hidden items-center gap-2 sm:inline-flex"
            data-testid="header-datetime"
          >
            {now ? (
              <>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <CalendarDays className="h-4 w-4 text-[#64748B]" aria-hidden />
                  <time dateTime={now.toISOString().slice(0, 10)}>
                    {formatHeaderDate(now)}
                  </time>
                </span>
                <span className="h-4 w-px bg-[#D8DEE8]" aria-hidden />
                <span className="whitespace-nowrap tabular-nums">
                  {formatHeaderTime(now)}
                </span>
              </>
            ) : (
              <span className="inline-flex h-4 w-40" aria-hidden />
            )}
          </div>
          <span className="hidden h-4 w-px bg-[#D8DEE8] sm:block" aria-hidden />
          <UserMenu variant="header" />
        </div>
      </div>

      {/* Breadcrumb strip */}
      <div className="flex h-10 items-center border-t border-[#E6EAF2] px-4 sm:px-6">
        <nav aria-label="Breadcrumb" className="min-w-0 text-[0.8125rem]">
          <ol className="flex flex-wrap items-center gap-1.5 text-[#64748B]">
            {crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1;
              return (
                <li key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1.5">
                  {index > 0 ? <span aria-hidden>/</span> : null}
                  {crumb.href && !last ? (
                    <Link
                      href={crumb.href}
                      className="truncate hover:text-[#0C5FFC] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={cn(
                        "truncate",
                        last ? "font-semibold text-[#0B2A4A]" : undefined,
                      )}
                      aria-current={last ? "page" : undefined}
                    >
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </header>
  );
}
