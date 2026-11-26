"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/components/providers/SessionProvider";
import { navItemsForRole } from "@/components/layout/nav-items";
import { cn } from "@/lib/utils";

type AppNavProps = {
  /** Sidebar uses vertical stack; header uses compact chips. */
  variant?: "sidebar" | "header";
  /** Icon-only rail with hover tooltips (desktop collapse). */
  collapsed?: boolean;
  /** Close mobile drawer after navigating. */
  onNavigate?: () => void;
};

export function AppNav({ variant = "sidebar", collapsed = false, onNavigate }: AppNavProps) {
  const { user, status } = useSession();
  const pathname = usePathname();

  if (status !== "authenticated" || !user) return null;

  const items = navItemsForRole(user.role);

  if (variant === "header") {
    return (
      <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-normal transition-colors",
                active
                  ? "bg-[var(--sf-surface)] text-[var(--sf-blue)]"
                  : "text-[var(--sf-muted)] hover:bg-[var(--sf-surface)] hover:text-[var(--sf-ink)]",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Main" className="space-y-1">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-label={collapsed ? item.label : undefined}
            onClick={onNavigate}
            className={cn(
              "group relative flex items-center rounded-xl text-sm font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]",
              collapsed ? "justify-center px-2 py-2.5" : "gap-2.5 px-3 py-2.5",
              active
                ? "bg-[linear-gradient(90deg,#0c5ffc_0%,#0c5ffc_60%,#15b9fe_100%)] text-white shadow-[0_4px_12px_-2px_rgba(12,95,252,0.35)]"
                : "text-[var(--sf-muted)] hover:bg-white hover:text-[var(--sf-ink)]",
            )}
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden />
            {!collapsed ? <span>{item.label}</span> : null}
            {collapsed ? (
              <span
                role="tooltip"
                className="pointer-events-none absolute left-[calc(100%+0.6rem)] top-1/2 z-[60] hidden -translate-y-1/2 whitespace-nowrap rounded-md bg-[var(--sf-ink)] px-2 py-1 text-xs font-normal text-white shadow-lg group-hover:block group-focus-visible:block"
              >
                {item.label}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
