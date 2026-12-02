"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Info, X } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { AppNav } from "@/components/layout/AppNav";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { cn } from "@/lib/utils";

function SidebarInfoBox({ collapsed }: { collapsed: boolean }) {
  if (collapsed) {
    return (
      <div className="group relative flex justify-center px-2 pb-4 pt-2">
        <span
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]"
          aria-label="Account menu is in the header"
        >
          <Info className="h-4 w-4" aria-hidden />
        </span>
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-[calc(100%+0.4rem)] z-[60] mb-1 hidden w-40 rounded-md bg-[var(--sf-ink)] px-2 py-1.5 text-xs font-normal text-white shadow-lg group-hover:block group-focus-within:block"
        >
          Use the header avatar for account and sign out.
        </span>
      </div>
    );
  }

  return (
    <div
      className="mx-4 mb-4 rounded-2xl border border-[#D6E4FF] bg-[#E8F1FF]/70 p-3"
      data-testid="sidebar-info-box"
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#0C5FFC] shadow-sm">
          <Info className="h-3.5 w-3.5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#0B2A4A]">Account &amp; sign out</p>
          <p className="mt-1 text-[0.6875rem] leading-relaxed text-[#5C6777]">
            Open the avatar menu in the top-right header for your profile and sign out.
          </p>
        </div>
      </div>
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

      <div className="mt-auto">
        <SidebarInfoBox collapsed={collapsed} />
      </div>
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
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
        <DashboardHeader
          mobileOpen={mobileOpen}
          onOpenMobile={() => setMobileOpen(true)}
          desktopCollapsed={desktopCollapsed}
          onToggleDesktop={() => setDesktopCollapsed((v) => !v)}
        />

        <div className="min-h-[calc(100vh-5.5rem)] bg-[var(--sf-bg)]">{children}</div>
      </div>
    </div>
  );
}
