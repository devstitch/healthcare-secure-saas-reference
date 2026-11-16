import Link from "next/link";
import { cn } from "@/lib/utils";

const GLYPHS = "·:+*=#%@░▒▓█/\\|_-";

const keyClass =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground shadow-[0_3px_0_0_oklch(0.8_0.016_254),0_6px_8px_-4px_oklch(0.21_0.028_262/0.28)] transition-[transform,box-shadow] duration-150 ease-out hover:-translate-y-px active:translate-y-[3px] active:shadow-[inset_0_1px_2px_oklch(0.21_0.028_262/0.14)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:translate-y-0 [font-family:var(--font-home-display),system-ui,sans-serif]";

const keyPrimaryClass =
  "border-primary bg-primary text-primary-foreground shadow-[0_3px_0_0_oklch(0.39_0.16_260),0_6px_8px_-4px_oklch(0.3_0.12_260/0.45)]";

function GlyphField() {
  const cells = Array.from({ length: 24 * 14 }, (_, i) => GLYPHS[i % GLYPHS.length]!);
  return (
    <div
      className="pointer-events-none absolute inset-0 grid grid-cols-[repeat(24,minmax(0,1fr))] grid-rows-[repeat(14,1rem)] gap-0 p-3 font-mono text-[0.65rem] leading-4 select-none opacity-95 [font-family:var(--font-home-mono),ui-monospace,monospace]"
      aria-hidden="true"
    >
      {cells.map((ch, i) => (
        <span
          key={i}
          className={cn(
            "text-primary/25",
            i % 5 === 0 && "text-primary/40",
            i % 7 === 0 && "text-primary/55",
            i % 11 === 0 && "text-primary/70",
          )}
        >
          {ch}
        </span>
      ))}
    </div>
  );
}

export function HomeLanding() {
  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground antialiased [font-family:var(--font-home-body),system-ui,sans-serif]">
      <div className="mx-auto w-[min(100%-2rem,72rem)]">
        <header className="flex items-center justify-between gap-4 border-b border-border py-5">
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [font-family:var(--font-home-display),system-ui,sans-serif]"
          >
            SecureFlow
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/register" className={keyClass}>
              Register
            </Link>
            <Link href="/login" className={cn(keyClass, keyPrimaryClass)}>
              Sign in
            </Link>
          </div>
        </header>

        <section
          className="grid min-h-[min(68vh,36rem)] grid-cols-1 items-center gap-8 py-10 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] md:gap-10 md:py-12"
          aria-labelledby="home-brand"
        >
          <div className="min-w-0">
            <h1
              id="home-brand"
              className="mb-2 break-words text-[clamp(2.5rem,5.2vw,3.75rem)] font-semibold leading-[1.02] tracking-tight text-foreground [font-family:var(--font-home-display),system-ui,sans-serif]"
            >
              SecureFlow
            </h1>
            <p className="mb-3 text-[clamp(1.5rem,3vw,2rem)] font-semibold leading-tight tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]">
              Intake without leaks.
            </p>
            <p className="mb-6 max-w-md text-[1.0625rem] text-muted-foreground">
              Client cases, documents and reveals stay behind roles, sessions and audit.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/login" className={cn(keyClass, keyPrimaryClass)}>
                Sign in
              </Link>
              <Link href="/register" className={keyClass}>
                Create account
              </Link>
            </div>
          </div>

          <div
            className="relative min-h-64 min-w-0 overflow-clip rounded-2xl border border-border bg-gradient-to-b from-background to-muted shadow-sm md:min-h-72"
            aria-label="Sample intake flow"
          >
            <GlyphField />
            <dl className="absolute inset-x-4 bottom-4 z-10 grid gap-2 rounded-lg border border-border bg-background/90 p-3.5 backdrop-blur-sm">
              <div className="flex justify-between gap-4 text-sm">
                <dt className="font-medium text-muted-foreground [font-family:var(--font-home-display),system-ui,sans-serif]">
                  Case
                </dt>
                <dd className="font-mono [font-family:var(--font-home-mono),ui-monospace,monospace]">
                  SUBMITTED
                </dd>
              </div>
              <div className="flex justify-between gap-4 text-sm">
                <dt className="font-medium text-muted-foreground [font-family:var(--font-home-display),system-ui,sans-serif]">
                  National ID
                </dt>
                <dd className="font-mono [font-family:var(--font-home-mono),ui-monospace,monospace]">
                  •••• 4821
                </dd>
              </div>
              <div className="flex justify-between gap-4 text-sm">
                <dt className="font-medium text-muted-foreground [font-family:var(--font-home-display),system-ui,sans-serif]">
                  Reveal
                </dt>
                <dd className="font-mono text-primary [font-family:var(--font-home-mono),ui-monospace,monospace]">
                  audited
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="border-t border-border py-14" aria-labelledby="home-moments">
          <h2
            id="home-moments"
            className="mb-2 text-[clamp(1.5rem,2.5vw,2rem)] font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]"
          >
            What stays closed
          </h2>
          <p className="mb-7 max-w-xl text-muted-foreground">
            The portal only shows what your role may see. The API decides access; the UI follows.
          </p>
          <dl className="overflow-clip rounded-lg border border-border">
            {[
              {
                title: "Cases",
                body: "Customers open and update their own intake. Team sees assigned work only.",
                wash: true,
              },
              {
                title: "Documents",
                body: "Uploads and downloads are scoped, time-bound and audited.",
              },
              {
                title: "Reveals",
                body: "Sensitive fields stay masked until a reasoned, logged reveal.",
              },
              {
                title: "Sessions",
                body: "Idle timeout and hard expiry clear the UI when the cookie dies.",
              },
            ].map((row) => (
              <div
                key={row.title}
                className={cn(
                  "grid gap-4 border-t border-border px-4 py-4 first:border-t-0 sm:grid-cols-[8rem_minmax(0,1fr)]",
                  row.wash ? "bg-secondary/60" : "bg-background",
                )}
              >
                <dt className="text-sm font-medium text-muted-foreground [font-family:var(--font-home-display),system-ui,sans-serif]">
                  {row.title}
                </dt>
                <dd className="m-0 text-foreground">{row.body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border-t border-border py-14" aria-labelledby="home-map">
          <h2
            id="home-map"
            className="mb-2 text-[clamp(1.5rem,2.5vw,2rem)] font-semibold tracking-tight [font-family:var(--font-home-display),system-ui,sans-serif]"
          >
            From intake to review
          </h2>
          <p className="mb-7 max-w-xl text-muted-foreground">
            Same record, different views — never a guess from the browser.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="min-w-0 rounded-2xl border border-border bg-foreground p-5 text-background">
              <h3 className="mb-3 text-sm font-medium text-background/60 [font-family:var(--font-home-display),system-ui,sans-serif]">
                Customer view
              </h3>
              <pre className="m-0 whitespace-pre-wrap break-words font-mono text-sm leading-relaxed [font-family:var(--font-home-mono),ui-monospace,monospace]">
                {`status: SUBMITTED
fullName: present
nationalId: •••• 4821
actions: update, upload`}
              </pre>
            </div>
            <div className="min-w-0 rounded-2xl border border-border bg-foreground p-5 text-background">
              <h3 className="mb-3 text-sm font-medium text-background/60 [font-family:var(--font-home-display),system-ui,sans-serif]">
                Team view
              </h3>
              <pre className="m-0 whitespace-pre-wrap break-words font-mono text-sm leading-relaxed [font-family:var(--font-home-mono),ui-monospace,monospace]">
                {`status: `}
                <span className="text-sky-300">IN_REVIEW</span>
                {`
fullName: present
nationalId: masked
actions: `}
                <span className="text-sky-300">reveal</span>
                {`, note`}
              </pre>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-6 pb-12">
          <p className="m-0 max-w-md text-muted-foreground">
            Ready to continue a case or start registration.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/login" className={cn(keyClass, keyPrimaryClass)}>
              Sign in
            </Link>
            <Link href="/register" className={keyClass}>
              Register
            </Link>
          </div>
        </div>

        <footer className="border-t border-border py-6 pb-10 text-sm text-muted-foreground">
          <p>
            <strong className="font-semibold text-foreground [font-family:var(--font-home-display),system-ui,sans-serif]">
              SecureFlow
            </strong>{" "}
            — secure client onboarding and document intake.
          </p>
        </footer>
      </div>
    </div>
  );
}
