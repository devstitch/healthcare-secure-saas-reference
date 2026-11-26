import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { CasePreviewCard } from "@/components/home/CasePreviewCard";
import { landing, landingCta } from "@/components/home/landing-styles";
import { cn } from "@/lib/utils";

export function LandingHero() {
  return (
    <section
      id="overview"
      className={cn(landing.gutter, "relative overflow-hidden pb-12 pt-10 lg:pb-20 lg:pt-16")}
      aria-labelledby="home-brand"
    >
      {/* Soft cyan glow — DevStitch hero atmosphere */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[28rem] bg-[radial-gradient(ellipse_at_50%_0%,rgba(21,185,254,0.18),transparent_55%),radial-gradient(ellipse_at_80%_20%,rgba(12,95,252,0.12),transparent_45%)]"
        aria-hidden
      />

      <div className={cn(landing.max, "relative grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10")}>
        <div className="sf-landing-rise flex min-w-0 flex-col items-start lg:col-span-7">
          <div className={cn(landing.pill, "mb-6")}>
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--sf-blue)]" aria-hidden />
            Secure intake · customer · team · admin
          </div>

          <h1 id="home-brand" className={cn(landing.h1, "mb-5 max-w-xl min-w-0 break-words")}>
            SecureFlow{" "}
            <span className="block sm:inline">
              for{" "}
              <span className={landing.gradientText}>regulated client onboarding</span>
            </span>
          </h1>

          <p className={cn(landing.muted, "mb-8 max-w-xl text-base leading-relaxed sm:text-[1.0625rem]")}>
            Collect cases and documents behind roles, sessions, and audit. TEAM reviews with
            masked fields; ADMIN assigns and break-glasses only when policy allows.
          </p>

          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <Link href="/register" className={landingCta("primary")}>
              Register customer
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link href="/login" className={landingCta("secondary")}>
              Sign in to workspace
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          <div
            className={cn(
              landing.mono,
              "mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.6875rem] text-[var(--sf-blue)]",
            )}
          >
            <span>submit / review / close</span>
            <span className="hidden h-3 w-px bg-[var(--sf-border)] sm:inline" aria-hidden />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sf-border)] bg-white/70 px-3 py-1 text-[var(--sf-ink)]">
              production readiness
            </span>
          </div>
        </div>

        <div className="sf-landing-rise-delay w-full min-w-0 lg:col-span-5">
          <CasePreviewCard />
        </div>
      </div>
    </section>
  );
}
