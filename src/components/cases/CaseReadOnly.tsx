import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { sfOutlineBtn } from "@/components/cases/case-form-styles";
import { Button } from "@/components/ui/button";
import type { CustomerCaseView } from "@/shared/types/dto";

/** Read-only case summary when `allowedActions` lacks `update` (H7-T5). */
export function CaseReadOnly({ caseData }: { caseData: CustomerCaseView }) {
  return (
    <main className="pb-16 text-[var(--sf-ink)]" data-testid="case-readonly">
      <section className="relative overflow-hidden border-b border-[var(--sf-border)] bg-[var(--sf-surface)] px-4 py-6 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_0%,rgba(21,185,254,0.14),transparent_50%),radial-gradient(ellipse_at_5%_50%,rgba(12,95,252,0.08),transparent_45%)]"
          aria-hidden
        />
        <div className="relative space-y-3">
          <Link
            href={`/cases/${caseData.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--sf-blue)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to case
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[clamp(1.5rem,2.5vw,1.875rem)] font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">
              Case
            </h1>
            <CaseStatusBadge status={caseData.status} />
          </div>
          <p className="max-w-xl text-sm text-[var(--sf-muted)]">
            This case cannot be edited in its current state.
          </p>
        </div>
      </section>

      <div className="px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Field label="Full name" value={caseData.fullName} />
            <Field label="Date of birth" value={caseData.dateOfBirth} />
            <Field label="Phone" value={caseData.phone} />
            <Field label="National ID" value={caseData.nationalId} testId="national-id-mask" mono />
            <div className="sm:col-span-2">
              <Field
                label="Address"
                value={`${caseData.address.line1}, ${caseData.address.city}, ${caseData.address.country}`}
              />
            </div>
            <div className="sm:col-span-2">
              <Field label="Reason" value={caseData.reason} />
            </div>
          </dl>
          <Button asChild variant="outline" className={sfOutlineBtn}>
            <Link href={`/cases/${caseData.id}`}>Back to case</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}

function Field({
  label,
  value,
  testId,
  mono,
}: {
  label: string;
  value: string;
  testId?: string;
  mono?: boolean;
}) {
  return (
    <div className="rounded-xl bg-[var(--sf-surface)]/70 px-3 py-2.5">
      <dt className="mb-1 text-[0.6875rem] font-medium uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
        {label}
      </dt>
      <dd
        className={mono ? "font-mono text-sm text-[var(--sf-ink)]" : "text-sm text-[var(--sf-ink)]"}
        data-testid={testId}
      >
        {value}
      </dd>
    </div>
  );
}
