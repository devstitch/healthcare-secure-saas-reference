import {
  formatTimelineDate,
  type StatusTimelineEntry,
} from "@/components/cases/status-timeline";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";

export function CaseStatusTimeline({ entries }: { entries: StatusTimelineEntry[] }) {
  return (
    <section aria-labelledby="case-timeline-heading" className="space-y-3">
      <h2 id="case-timeline-heading" className="text-lg font-semibold">
        Status timeline
      </h2>
      <ol className="space-y-3 border-l border-border pl-4" data-testid="status-timeline">
        {entries.map((entry, index) => (
          <li key={`${entry.status}-${entry.at}-${index}`} className="relative space-y-1">
            <span
              className="absolute -left-[1.3rem] top-1.5 h-2.5 w-2.5 rounded-full bg-primary"
              aria-hidden
            />
            <div className="flex flex-wrap items-center gap-2">
              <CaseStatusBadge status={entry.status} testId="timeline-status-badge" />
              <time className="text-sm text-muted-foreground" dateTime={entry.at}>
                {formatTimelineDate(entry.at)}
              </time>
            </div>
            <p className="text-xs text-muted-foreground">
              {index === 0 && entries.length === 1
                ? "Current status"
                : entryActorLabel(entry.status)}
            </p>
          </li>
        ))}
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
  return "SecureFlow";
}
