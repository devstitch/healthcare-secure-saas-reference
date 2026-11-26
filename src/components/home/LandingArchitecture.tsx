import {
  Database,
  FileLock2,
  KeyRound,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { landing } from "@/components/home/landing-styles";
import { cn } from "@/lib/utils";

const NODES = [
  {
    step: "01",
    icon: LayoutDashboard,
    title: "Role workspaces",
    body: "Patient, front desk, clinician, admin, and privacy share one Next.js app — each page reads through server queries and allowedActions.",
    tag: "UX clarity",
  },
  {
    step: "02",
    icon: ShieldCheck,
    title: "Auth & policy",
    body: "HTTP-only sessions. Authorization via canHealth() — care team, emergency, and role never come from the request body.",
    tag: "Secure access",
  },
  {
    step: "03",
    icon: KeyRound,
    title: "Minimum necessary",
    body: "Role DTOs hide clinical content from front desk, admin, and privacy. Insurance reveal needs a reason and re-masks.",
    tag: "Zero exposure",
  },
  {
    step: "04",
    icon: Database,
    title: "Postgres & Prisma",
    body: "Patients, appointments, intakes, and documents with field encryption and transactional state change + audit together.",
    tag: "Reliable data",
  },
  {
    step: "05",
    icon: FileLock2,
    title: "Documents & MinIO",
    body: "Magic-byte checked uploads. Fresh signed download URLs that never appear in the page DOM.",
    tag: "Scoped files",
  },
  {
    step: "06",
    icon: ScrollText,
    title: "Audit & emergency",
    body: "Every PHI read is audited before data returns. Clinician emergency access is time-boxed and reviewed by the privacy officer.",
    tag: "Ops visibility",
  },
] as const;

export function LandingArchitecture() {
  return (
    <section
      className={cn(landing.gutter, landing.section, "bg-[var(--sf-bg)]")}
      aria-labelledby="arch-heading"
    >
      <div className={landing.max}>
        <div className="mb-10 max-w-2xl">
          <p className={cn(landing.mono, "mb-3 text-[0.6875rem] font-medium text-[var(--sf-blue)]")}>
            Product architecture blueprint
          </p>
          <h2 id="arch-heading" className={landing.h2}>
            How SecureFlow keeps intake closed.
          </h2>
          <p className={cn(landing.muted, "mt-3 text-base leading-relaxed")}>
            One application, five roles, server-enforced boundaries — from patient portal to
            privacy audit explorer.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {NODES.map((node) => (
            <article key={node.step} className={cn(landing.panel, "flex flex-col gap-4")}>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    landing.mono,
                    "text-[0.6875rem] font-medium text-[var(--sf-blue)]",
                  )}
                >
                  {node.step}
                </span>
                <node.icon className="h-5 w-5 text-[var(--sf-blue)]" aria-hidden />
              </div>
              <div>
                <h3 className={cn(landing.h3, "mb-2")}>{node.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--sf-muted)]">{node.body}</p>
              </div>
              <span
                className={cn(
                  landing.mono,
                  "mt-auto inline-flex w-fit rounded-md bg-[var(--sf-surface)] px-2 py-1 text-[0.6875rem] text-[var(--sf-ink)]",
                )}
              >
                {node.tag}
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
