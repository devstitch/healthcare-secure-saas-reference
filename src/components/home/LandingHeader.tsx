"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { UserMenu } from "@/components/layout/UserMenu";
import { useSession } from "@/components/providers/SessionProvider";
import { landing, landingCta } from "@/components/home/landing-styles";
import { cn } from "@/lib/utils";

export function LandingHeader() {
  const { status } = useSession();
  // Always mount UserMenu so the sign-out overlay survives status → unauthenticated.
  const showAuthLinks = status === "unauthenticated";

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--sf-border)] bg-[var(--sf-bg)]/90 backdrop-blur-xl">
      <div className={cn(landing.gutter, "flex h-16 w-full items-center justify-between")}>
        <Link
          href="/"
          className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
        >
          <BrandLogo size={32} priority className="rounded-md" />
          <span className={cn(landing.display, "text-[1.05rem] font-semibold tracking-tight text-[var(--sf-ink)]")}>
            SecureFlow
          </span>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-4" aria-label="Primary">
          {showAuthLinks ? (
            <>
              <Link
                href="/login"
                className="hidden text-sm font-medium text-[var(--sf-muted)] hover:text-[var(--sf-ink)] sm:inline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
              >
                Sign in
              </Link>
              <Link href="/register" className={landingCta("nav")}>
                Register
              </Link>
            </>
          ) : null}
          <UserMenu />
        </nav>
      </div>
    </header>
  );
}
