import { EyeOff, FileText } from "lucide-react";
import { landing } from "@/components/home/landing-styles";
import { cn } from "@/lib/utils";

/** Static TEAM-masked case demo — mirrors real DTOs, not live data. */
export function CasePreviewCard() {
  return (
    <div className={cn(landing.panel, "relative w-full overflow-hidden p-0")}>
      <div className="flex items-center justify-between border-b border-[var(--sf-border)] bg-[var(--sf-surface)] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--sf-blue)]" aria-hidden />
          <span className={cn(landing.mono, "text-[0.6875rem] font-medium text-[var(--sf-ink)]")}>
            case_view · team_masked
          </span>
        </div>
        <span className={cn(landing.mono, "text-[0.6875rem] text-[var(--sf-muted)]")}>dto only</span>
      </div>

      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className={cn(landing.mono, "block text-[0.6875rem] text-[var(--sf-muted)]")}>
              Case reference
            </span>
            <span className={cn(landing.mono, "text-sm font-medium text-[var(--sf-ink)]")}>
              case_01HX9K2M…
            </span>
          </div>
          <span className="rounded-md bg-[var(--sf-surface)] px-2 py-0.5 text-[0.6875rem] font-medium text-[var(--sf-blue)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
            IN_REVIEW
          </span>
        </div>

        <div className="space-y-2.5 rounded-md bg-[var(--sf-surface)]/70 p-3">
          <Row label="Full name" value="Alex Rivera" />
          <Row label="City / country" value="Berlin · DE" />
          <Row label="Phone" value="+49 ••••• 4109" masked />
          <Row label="National ID" value="•••• 4821" masked />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-md border border-[var(--sf-border)] bg-white p-3">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="h-5 w-5 shrink-0 text-[var(--sf-blue)]" aria-hidden />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[var(--sf-ink)]">passport_scan.pdf</p>
              <p className={cn(landing.mono, "text-[0.6875rem] text-[var(--sf-muted)]")}>
                READY · signed URL on demand
              </p>
            </div>
          </div>
          <span className={cn(landing.mono, "text-[0.6875rem] text-[var(--sf-muted)]")}>scoped</span>
        </div>

        <div className="flex items-center justify-between gap-2 text-sm text-[var(--sf-muted)]">
          <div className="flex items-center gap-1.5">
            <EyeOff className="h-4 w-4 text-[var(--sf-blue)]" aria-hidden />
            <span>Masking active for TEAM</span>
          </div>
          <span className={cn(landing.mono, "text-[0.6875rem] font-medium text-[var(--sf-blue)]")}>
            reveal = audited
          </span>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, masked }: { label: string; value: string; masked?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-[var(--sf-muted)]">{label}</span>
      <span
        className={cn(
          "font-medium text-[var(--sf-ink)]",
          masked &&
            "rounded bg-white px-1.5 py-0.5 text-[0.6875rem] [font-family:var(--font-home-mono),ui-monospace,monospace]",
        )}
      >
        {value}
      </span>
    </div>
  );
}
