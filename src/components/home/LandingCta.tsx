import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { landing, landingCta } from "@/components/home/landing-styles";
import { cn } from "@/lib/utils";

export function LandingCta() {
  return (
    <section
      className={cn(landing.gutter, landing.section, "bg-[var(--sf-surface)]")}
      aria-labelledby="cta-heading"
    >
      <div className={cn(landing.max, "relative overflow-hidden rounded-xl border border-[var(--sf-border)] bg-white px-6 py-12 sm:px-10 lg:px-14 lg:py-16")}>
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(21,185,254,0.25),transparent_65%)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(12,95,252,0.18),transparent_65%)]"
          aria-hidden
        />

        <div className="relative z-10 max-w-2xl">
          <h2 id="cta-heading" className={cn(landing.h2, "mb-4")}>
            Have a case that needs to move forward?
          </h2>
          <p className={cn(landing.muted, "mb-8 text-base leading-relaxed sm:text-[1.0625rem]")}>
            Register as a customer to open intake, or sign in to your TEAM / ADMIN workspace. Same
            API contract — role-scoped DTOs and allowedActions drive every screen.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/register" className={landingCta("primary")}>
              Register customer
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link href="/login" className={landingCta("secondary")}>
              Sign in
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <p
            className={cn(
              landing.mono,
              "mt-10 text-[0.6875rem] text-[var(--sf-muted)]",
            )}
          >
            Next.js · Prisma · Postgres · MinIO · Argon2id · AES-256-GCM
          </p>
        </div>
      </div>
    </section>
  );
}
