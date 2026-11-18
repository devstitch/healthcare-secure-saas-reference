import {
  formatTimelineDate,
  type StatusTimelineEntry,
} from "@/components/cases/status-timeline";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { cn } from "@/lib/utils";

function hasValidDate(iso: string): boolean {
  return Boolean(iso) && !Number.isNaN(new Date(iso).getTime());
}

export function CaseStatusTimeline({ entries }: { entries: StatusTimelineEntry[] }) {
  const lastIndex = entries.length - 1;

  return (
    <section aria-labelledby="case-timeline-heading" className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id="case-timeline-heading"
          className="text-lg font-semibold tracking-tight text-[var(--sf-ink)] [font-family:var(--font-home-display),system-ui,sans-serif]"
        >
          Status timeline
        </h2>
        <span className="text-[0.6875rem] font-medium uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
          Lifecycle
        </span>
      </div>

      <ol className="space-y-3" data-testid="status-timeline">
        {entries.map((entry, index) => {
          const isCurrent = index === lastIndex;
          const showDate = hasValidDate(entry.at);

          return (
            <li
              key={`${entry.status}-${entry.at}-${index}`}
              className={cn(
                isCurrent &&
                  "rounded-xl bg-[var(--sf-surface)]/90 ring-1 ring-[var(--sf-border)]",
              )}
            >
              <div
                className={cn(
                  "flex flex-col-reverse gap-1.5 px-3 py-3",
                  !isCurrent && "rounded-xl hover:bg-[var(--sf-surface)]/50",
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <CaseStatusBadge status={entry.status} testId="timeline-status-badge" />
                  {showDate ? (
                    <time
                      className="text-xs text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]"
                      dateTime={entry.at}
                    >
                      {formatTimelineDate(entry.at)}
                    </time>
                  ) : null}
                </div>
                <p className="text-xs text-[var(--sf-muted)]">
                  {isCurrent ? "Current status" : entryActorLabel(entry.status)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Never show real actor names — customer-safe labels only. */
function entryActorLabel(status: string): string {
  if (status === "DRAFT" || status === "SUBMITTED") return "You";
  if (status === "INFO_REQUESTED") return "SecureFlow team";
  if (status === "IN_REVIEW" || status === "APPROVED" || status === "REJECTED") {
    return "SecureFlow team";
  }
  if (status === "CLOSED") return "SecureFlow";
  return "SecureFlow";
}
