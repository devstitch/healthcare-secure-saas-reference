import { cn } from "@/lib/utils";

/** DevStitch-inspired landing chrome — scoped via `.sf-landing` tokens in globals.css */
export const landing = {
  shell:
    "sf-landing min-h-screen flex flex-col overflow-x-clip bg-[var(--sf-bg)] text-[var(--sf-ink)] antialiased [font-family:var(--font-home-body),system-ui,sans-serif]",
  display: "[font-family:var(--font-home-display),system-ui,sans-serif]",
  mono: "[font-family:var(--font-home-mono),ui-monospace,monospace]",
  gutter: "px-5 sm:px-8 lg:px-12",
  max: "mx-auto w-full max-w-6xl",
  section: "py-16 lg:py-24",
  muted: "text-[var(--sf-muted)]",
  h1: "text-[clamp(2rem,4.5vw,3.25rem)] font-semibold leading-[1.15] tracking-[-0.025em] text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]",
  h2: "text-[clamp(1.75rem,3.5vw,2.25rem)] font-semibold leading-[1.2] tracking-[-0.025em] text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]",
  h3: "text-lg font-semibold tracking-[-0.01em] text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]",
  pill: "inline-flex items-center gap-2 rounded-full border border-[var(--sf-border)] bg-[var(--sf-surface)] px-4 py-1.5 text-[0.6875rem] font-medium text-[var(--sf-ink)] [font-family:var(--font-home-mono),ui-monospace,monospace] tracking-[0.02em]",
  panel:
    "rounded-lg border border-[var(--sf-border)] bg-white p-5 shadow-[0_1px_2px_rgba(12,95,252,0.04)]",
  gradientText:
    "bg-[linear-gradient(90deg,#0c5ffc_0%,#0c5ffc_55%,#15b9fe_100%)] bg-clip-text text-transparent",
} as const;

export function landingCta(variant: "primary" | "secondary" | "nav" = "primary") {
  return cn(
    "inline-flex h-12 items-center justify-center gap-2 rounded-[4px] px-6 text-[0.8125rem] font-medium transition-[opacity,box-shadow,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sf-blue)] focus-visible:ring-offset-2",
    variant === "primary" &&
      "bg-[linear-gradient(90deg,#0c5ffc_0%,#0c5ffc_60%,#15b9fe_100%)] text-white shadow-[0_4px_12px_-2px_rgba(12,95,252,0.35)] hover:opacity-95 [font-family:var(--font-home-mono),ui-monospace,monospace] tracking-[0.05em]",
    variant === "secondary" &&
      "border border-[var(--sf-blue)] bg-transparent text-[var(--sf-blue)] hover:bg-[var(--sf-surface)] [font-family:var(--font-home-body),system-ui,sans-serif]",
    variant === "nav" &&
      "h-9 px-3.5 text-[0.6875rem] tracking-[0.05em] bg-[linear-gradient(90deg,#0c5ffc_0%,#0c5ffc_60%,#15b9fe_100%)] text-white shadow-[0_4px_12px_-2px_rgba(12,95,252,0.35)] hover:opacity-95 [font-family:var(--font-home-mono),ui-monospace,monospace]",
  );
}
