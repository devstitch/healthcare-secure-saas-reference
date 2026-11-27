"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { LogOut, Menu, X } from "lucide-react";
import { AuthTransitionOverlay } from "@/components/auth/AuthTransitionOverlay";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { AppNav } from "@/components/layout/AppNav";
import { UserMenu } from "@/components/layout/UserMenu";
import { workspaceLabelForRole } from "@/components/layout/nav-items";
import { useSession } from "@/components/providers/SessionProvider";
import { roleBadgeLabel } from "@/client/session";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

function initialsFromDisplayName(name: string | undefined): string {
  if (!name?.trim()) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase();
}

function SidebarAccount({ collapsed }: { collapsed: boolean }) {
  const { user, status, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  async function onSignOut() {
    setSigningOut(true);
    try {
      await signOut({ broadcast: true });
    } catch {
      setSigningOut(false);
    }
  }

  if (signingOut) {
    return <AuthTransitionOverlay open variant="signout" />;
  }

  if (status !== "authenticated" || !user) return null;

  const displayName = user.displayName || "Account";

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2 border-t border-[var(--sf-border)] pt-3">
        <div className="group relative">
          <Avatar className="h-9 w-9" aria-label={displayName}>
            <AvatarFallback>{initialsFromDisplayName(displayName)}</AvatarFallback>
          </Avatar>
          <span
            role="tooltip"
            className="pointer-events-none absolute left-[calc(100%+0.6rem)] top-1/2 z-[60] hidden -translate-y-1/2 whitespace-nowrap rounded-md bg-[var(--sf-ink)] px-2 py-1 text-xs font-normal text-white shadow-lg group-hover:block"
          >
            {displayName}
          </span>
        </div>
        <button
          type="button"
          className="group relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C6777] hover:bg-white hover:text-[var(--sf-blue)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
          aria-label="Sign out"
          onClick={() => void onSignOut()}
        >
          <LogOut className="h-4 w-4" aria-hidden />
          <span
            role="tooltip"
            className="pointer-events-none absolute left-[calc(100%+0.6rem)] top-1/2 z-[60] hidden -translate-y-1/2 whitespace-nowrap rounded-md bg-[var(--sf-ink)] px-2 py-1 text-xs font-normal text-white shadow-lg group-hover:block"
          >
            Sign out
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3 border-t border-[var(--sf-border)] pt-3">
      <div className="flex items-center gap-3 px-1">
        <Avatar className="h-9 w-9 shrink-0">
          <AvatarFallback>{initialsFromDisplayName(displayName)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-normal text-[var(--sf-ink)]" title={displayName}>
            {displayName}
          </p>
          <p
            className="truncate text-[0.6875rem] uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]"
            data-testid="sidebar-role-badge"
          >
            {roleBadgeLabel(user.role)}
          </p>
        </div>
      </div>
      <button
        type="button"
        className="inline-flex w-full items-center justify-center gap-2 rounded-[4px] border border-[var(--sf-border)] bg-white px-3 py-2 text-sm font-normal text-[#5C6777] hover:bg-[var(--sf-surface)] hover:text-[var(--sf-blue)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
        onClick={() => void onSignOut()}
      >
        <LogOut className="h-4 w-4" aria-hidden />
        Sign out
      </button>
    </div>
  );
}

function SidebarBody({
  collapsed,
  onNavigate,
  onClose,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  return (
    <>
      <div
        className={cn(
          "flex h-14 shrink-0 items-center gap-2 border-b border-[var(--sf-border)]",
          collapsed ? "justify-center px-2" : "px-4",
        )}
      >
        <BrandLogo size={24} className="rounded" />
        {!collapsed ? (
          <Link
            href="/"
            onClick={onNavigate}
            className="min-w-0 flex-1 truncate text-sm font-semibold leading-none tracking-tight text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
          >
            SecureFlow
          </Link>
        ) : null}
        {onClose ? (
          <button
            type="button"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--sf-ink)] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
            aria-label="Close sidebar"
            onClick={onClose}
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        ) : null}
      </div>

      <div
        className={cn(
          "min-w-0 flex-1 pt-3 pb-2",
          // Collapsed tooltips sit outside the rail — avoid overflow-y:auto here or
          // CSS forces overflow-x:auto too and shows a bogus horizontal scrollbar.
          collapsed ? "overflow-visible px-2" : "overflow-x-hidden overflow-y-auto px-4",
        )}
      >
        {!collapsed ? (
          <p className="mb-2 px-3 text-[0.6875rem] font-medium uppercase tracking-wider text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
            Navigation
          </p>
        ) : null}
        <AppNav variant="sidebar" collapsed={collapsed} onNavigate={onNavigate} />
      </div>

      <div className={cn("mt-auto pb-4", collapsed ? "px-2" : "px-4")}>
        <SidebarAccount collapsed={collapsed} />
      </div>
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const workspace = user ? workspaceLabelForRole(user.role) : "Workspace";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  return (
    <div className="sf-app min-h-screen overflow-x-clip bg-[var(--sf-bg)] text-[var(--sf-ink)] antialiased [font-family:var(--font-home-body),system-ui,sans-serif]">
      {/* Desktop sidebar */}
      <aside
        id="app-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-50 hidden min-w-0 flex-col border-r border-[var(--sf-border)] bg-[var(--sf-surface)] transition-[width] duration-200 lg:flex",
          desktopCollapsed ? "w-16 overflow-visible" : "w-52 overflow-x-hidden",
        )}
      >
        <SidebarBody collapsed={desktopCollapsed} />
      </aside>

      {/* Mobile drawer */}
      <div
        className={cn(
          "fixed inset-0 z-[60] lg:hidden",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        aria-hidden={!mobileOpen}
        // Closed drawer must not be focusable either (axe aria-hidden-focus): inert removes it
        // from the tab order and the accessibility tree together.
        inert={!mobileOpen}
      >
        <button
          type="button"
          className={cn(
            "absolute inset-0 bg-[rgba(12,20,48,0.4)] transition-opacity",
            mobileOpen ? "opacity-100" : "opacity-0",
          )}
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
        <aside
          className={cn(
            "absolute inset-y-0 left-0 flex w-52 max-w-[85vw] flex-col border-r border-[var(--sf-border)] bg-[var(--sf-surface)] shadow-[0_24px_60px_-24px_rgba(12,20,48,0.45)] transition-transform duration-200",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <SidebarBody
            collapsed={false}
            onNavigate={() => setMobileOpen(false)}
            onClose={() => setMobileOpen(false)}
          />
        </aside>
      </div>

      {/* Main column */}
      <div
        className={cn(
          "transition-[padding] duration-200",
          desktopCollapsed ? "lg:pl-16" : "lg:pl-52",
        )}
      >
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-[var(--sf-border)] bg-[var(--sf-bg)]/90 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-2 text-sm leading-none text-[var(--sf-muted)]">
            <button
              type="button"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--sf-ink)] hover:bg-[var(--sf-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)] lg:hidden"
              aria-label="Open sidebar"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--sf-ink)] hover:bg-[var(--sf-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)] lg:inline-flex"
              aria-label={desktopCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-pressed={desktopCollapsed}
              onClick={() => setDesktopCollapsed((v) => !v)}
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>

            <Link
              href="/"
              className="inline-flex h-9 shrink-0 items-center lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
              aria-label="SecureFlow home"
            >
              <BrandLogo size={24} className="rounded" />
            </Link>
            <span className="truncate leading-none text-[var(--sf-blue)]">{workspace}</span>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <span
                className="hidden items-center gap-1.5 rounded-full bg-[var(--sf-surface)] px-2.5 py-1 text-[0.6875rem] font-medium uppercase tracking-wide text-[var(--sf-ink)] sm:inline-flex [font-family:var(--font-home-mono),ui-monospace,monospace]"
                data-testid="header-role-badge"
              >
                {roleBadgeLabel(user.role)}
              </span>
            ) : null}
            <UserMenu />
          </div>
        </header>

        <div className="min-h-[calc(100vh-3.5rem)] bg-[var(--sf-bg)]">{children}</div>
      </div>
    </div>
  );
}
