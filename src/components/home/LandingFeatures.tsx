import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { landing } from "@/components/home/landing-styles";
import { cn } from "@/lib/utils";

const SERVICES = [
  {
    index: "01",
    label: "Patient",
    title: "My care portal",
    body: "Profile, appointments, intake, and shared documents — only your own record, with an access report you can read.",
    href: "/register",
    cta: "Register as patient",
  },
  {
    index: "02",
    label: "Workforce",
    title: "Desk, chart & admin",
    body: "Front desk schedules and registers. Clinicians chart care-team patients. Admins manage users and care team — never clinical data.",
    href: "/login",
    cta: "Sign in to workspace",
  },
  {
    index: "03",
    label: "Privacy",
    title: "Audit & emergency review",
    body: "Privacy officers explore PHI access events, export access reports, and review emergency grants for appropriateness.",
    href: "/login",
    cta: "Sign in as privacy",
  },
] as const;

export function LandingFeatures() {
  return (
    <section
      className={cn(landing.gutter, landing.section, "bg-[var(--sf-surface)]")}
      aria-labelledby="features-heading"
    >
      <div className={landing.max}>
        <div className="mb-10 max-w-2xl">
          <h2 id="features-heading" className={landing.h2}>
            Build the right intake. Then keep every access accountable.
          </h2>
          <p className={cn(landing.muted, "mt-3 text-base leading-relaxed")}>
            Role-scoped workspaces for patient intake — minimum necessary data, audited PHI reads.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {SERVICES.map((service) => (
            <article
              key={service.index}
              className="flex flex-col rounded-lg border border-[var(--sf-border)] bg-white p-6"
            >
              <span className={cn(landing.mono, "mb-4 text-[0.6875rem] text-[var(--sf-blue)]")}>
                {service.index} {service.label}
              </span>
              <h3 className={cn(landing.h3, "mb-3")}>{service.title}</h3>
              <p className="mb-6 flex-1 text-sm leading-relaxed text-[var(--sf-muted)]">
                {service.body}
              </p>
              <Link
                href={service.href}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--sf-blue)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
              >
                {service.cta}
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
