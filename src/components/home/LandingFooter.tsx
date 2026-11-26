import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { landing } from "@/components/home/landing-styles";
import { cn } from "@/lib/utils";

const linkClass =
  "text-sm text-[var(--sf-muted)] transition-colors hover:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]";

const headingClass = cn(
  landing.mono,
  "mb-4 text-[0.625rem] font-medium uppercase tracking-[0.08em] text-[var(--sf-ink)]",
);

const quickLinks = [
  { href: "/login", label: "Sign in" },
  { href: "/register", label: "Register" },
  // { href: "/#overview", label: "Overview" },
] as const;

const legalLinks = [
  { href: "/legal/privacy", label: "Privacy Policy" },
  { href: "/security", label: "Security Architecture" },
] as const;

function FooterNavLink({ href, label }: { href: string; label: string }) {
  // Native <a> for hash targets so CSS scroll-behavior: smooth applies.
  if (href.includes("#")) {
    return (
      <a href={href} className={linkClass}>
        {label}
      </a>
    );
  }
  return (
    <Link href={href} className={linkClass}>
      {label}
    </Link>
  );
}

export function LandingFooter() {
  return (
    <footer className={cn(landing.gutter, "bg-[var(--sf-surface)] pt-12 pb-4 lg:pt-16")}>
      <div
        className={cn(
          landing.max,
          "grid gap-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,0.7fr))] lg:gap-12",
        )}
      >
        <div className="max-w-md">
          <div className="flex items-start gap-2.5">
            <BrandLogo size={28} className="mt-0.5 rounded-md" />
            <div className="min-w-0">
              <p className={cn(landing.display, "text-base font-semibold tracking-tight text-[var(--sf-ink)]")}>
                SecureFlow
              </p>
              <p
                className={cn(
                  landing.mono,
                  "mt-0.5 text-[0.625rem] font-medium uppercase tracking-[0.08em] text-[var(--sf-muted)]",
                )}
              >
                Built by DevStitch
              </p>
            </div>
          </div>

          <p className={cn(landing.muted, "mt-4 text-sm leading-relaxed")}>
            Secure client onboarding and document intake — roles, sessions, masking, and audit
            enforced on the server.
          </p>

          {/* <div
            className={cn(
              landing.mono,
              "mt-5 inline-flex items-center gap-2 rounded-full border border-[var(--sf-border)] bg-white px-3 py-1.5 text-[0.6875rem] text-[var(--sf-muted)]",
            )}
          >
            All systems operational
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />
          </div> */}
        </div>

        <nav aria-label="Quick links">
          <p className={headingClass}>Quick links</p>
          <ul className="flex flex-col gap-2.5">
            {quickLinks.map((link) => (
              <li key={link.href}>
                <FooterNavLink href={link.href} label={link.label} />
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Security and legal">
          <p className={headingClass}>Security &amp; legal</p>
          <ul className="flex flex-col gap-2.5">
            {legalLinks.map((link) => (
              <li key={link.href}>
                <FooterNavLink href={link.href} label={link.label} />
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div
        className={cn(
          landing.max,
          landing.mono,
          "mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--sf-border)] pt-5 text-[0.6875rem] text-[var(--sf-muted)]",
        )}
      >
        <p>SecureFlow reference · intake without leaks</p>
        <p>© {new Date().getFullYear()} DevStitch</p>
      </div>
    </footer>
  );
}
