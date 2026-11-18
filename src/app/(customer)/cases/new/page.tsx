import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CaseForm } from "@/components/cases/CaseForm";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = {
  title: pageTitle("New case"),
};

export default function NewCasePage() {
  return (
    <main className="pb-16 text-[var(--sf-ink)]">
      <section className="relative overflow-hidden border-b border-[var(--sf-border)] bg-[var(--sf-surface)] px-4 py-6 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_0%,rgba(21,185,254,0.14),transparent_50%),radial-gradient(ellipse_at_5%_50%,rgba(12,95,252,0.08),transparent_45%)]"
          aria-hidden
        />
        <div className="relative space-y-4">
          <Link
            href="/cases"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--sf-blue)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to my cases
          </Link>
          <h1 className="text-[clamp(1.5rem,2.5vw,1.875rem)] font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">
            Start a new case
          </h1>
          <p className="max-w-xl text-sm text-[var(--sf-muted)]">
            Enter intake details to open a draft case. You can upload documents and submit when
            ready.
          </p>
        </div>
      </section>

      <div className="px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl rounded-2xl border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)] sm:p-6">
          <CaseForm mode="create" />
        </div>
      </div>
    </main>
  );
}
