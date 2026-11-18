import type { ReactNode } from "react";
import Link from "next/link";
import { LandingFooter } from "@/components/home/LandingFooter";
import { LandingHeader } from "@/components/home/LandingHeader";
import { landing } from "@/components/home/landing-styles";
import { cn } from "@/lib/utils";

type LegalDocShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
};

export function LegalDocShell({ eyebrow, title, description, children }: LegalDocShellProps) {
  return (
    <div className={landing.shell}>
      <LandingHeader />
      <main className="flex-1">
        <article className={cn(landing.gutter, "pb-16 pt-10 lg:pb-24 lg:pt-14")}>
          <div className={cn(landing.max, "max-w-7xl")}>
            <p className="mb-6 text-sm">
              <Link
                href="/"
                className="font-medium text-[var(--sf-blue)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)]"
              >
                ← Back to SecureFlow
              </Link>
            </p>
            <p className={cn(landing.mono, "mb-3 text-[0.6875rem] font-medium text-[var(--sf-blue)]")}>
              {eyebrow}
            </p>
            <h1 className={cn(landing.h1, "mb-4")}>{title}</h1>
            <p className={cn(landing.muted, "mb-10 text-base leading-relaxed")}>{description}</p>
            <div className="space-y-8 text-[var(--sf-ink)]">{children}</div>
          </div>
        </article>
      </main>
      <LandingFooter />
    </div>
  );
}

export function DocSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className={cn(landing.h3)}>{title}</h2>
      <div className={cn(landing.muted, "space-y-3 text-sm leading-relaxed sm:text-[0.9375rem]")}>
        {children}
      </div>
    </section>
  );
}

export function DocList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
