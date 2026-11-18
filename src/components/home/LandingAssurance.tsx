import { Check } from "lucide-react";
import { landing } from "@/components/home/landing-styles";
import { cn } from "@/lib/utils";

const STAGES = [
  {
    title: "Draft & submit",
    subtitle: "Customer owns the record",
    body: "Required fields, at least one document, then SUBMITTED. No skip-level status from the browser.",
    items: ["Own cases only", "Upload allowlisted types", "Session-bound actor", "DTO responses"],
  },
  {
    title: "Review & request info",
    subtitle: "TEAM on assigned work",
    body: "IN_REVIEW with masked PII. Request more info or approve/reject through the server state machine.",
    items: ["Masked national ID", "Audited reveal", "Notes on the case", "Allowed transitions"],
  },
  {
    title: "Close & oversee",
    subtitle: "ADMIN accountability",
    body: "Assign reviewers, close cases, read append-only audit, and break-glass only with a reason and timer.",
    items: ["User management", "Case assignment", "Audit viewer", "Time-boxed break-glass"],
  },
] as const;

export function LandingAssurance() {
  return (
    <section
      className={cn(landing.gutter, landing.section, "bg-[var(--sf-bg)]")}
      aria-labelledby="assurance-heading"
    >
      <div className={landing.max}>
        <div className="mb-10 max-w-2xl">
          <h2 id="assurance-heading" className={landing.h2}>
            From first draft to continuous case evolution.
          </h2>
          <p className={cn(landing.muted, "mt-3 text-base leading-relaxed")}>
            The goal is not every feature — it is the right version of intake for each role, with
            proof in the audit log.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {STAGES.map((stage) => (
            <article
              key={stage.title}
              className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] p-6"
            >
              <h3 className={cn(landing.h3, "mb-1")}>{stage.title}</h3>
              <p className={cn(landing.mono, "mb-3 text-[0.6875rem] text-[var(--sf-blue)]")}>
                {stage.subtitle}
              </p>
              <p className="mb-5 text-sm leading-relaxed text-[var(--sf-muted)]">{stage.body}</p>
              <ul className="space-y-2">
                {stage.items.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-[var(--sf-ink)]">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sf-blue)]" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
