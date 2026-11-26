import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { landing } from "@/components/home/landing-styles";
import { cn } from "@/lib/utils";

const SERVICES = [
  {
    index: "01",
    label: "Customers",
    title: "Case intake",
    body: "Open cases, fill PII fields, upload PDF/JPG/PNG, and submit when ready. Edits stay in DRAFT or INFO_REQUESTED only.",
    href: "/register",
    cta: "Register customer",
  },
  {
    index: "02",
    label: "Team",
    title: "Masked review",
    body: "Assignees see assigned work with sensitive fields masked. Reveal with a reason, leave notes, and run status transitions.",
    href: "/login",
    cta: "Sign in to review",
  },
  {
    index: "03",
    label: "Admin",
    title: "Assign & audit",
    body: "Assign cases, manage users, read the audit log, and start break-glass for time-boxed elevated access when needed.",
    href: "/login",
    cta: "Sign in as admin",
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
            Build the right intake. Then keep every action accountable.
          </h2>
          <p className={cn(landing.muted, "mt-3 text-base leading-relaxed")}>
            Senior product controls for the path between a customer submission and a closed case.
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
