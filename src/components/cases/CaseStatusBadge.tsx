import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-secondary text-secondary-foreground",
  SUBMITTED: "bg-primary/15 text-primary",
  IN_REVIEW: "bg-primary/15 text-primary",
  // Tinted destructive fills fail WCAG AA on 12px text; use border + solid bg.
  INFO_REQUESTED: "border border-destructive/40 bg-background text-destructive",
  APPROVED: "bg-emerald-100 text-emerald-900",
  REJECTED: "border border-destructive/40 bg-background text-destructive",
  CLOSED: "bg-muted text-muted-foreground",
};

export function CaseStatusBadge({ status }: { status: string }) {
  return (
    <span
      data-testid="status-badge"
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
        STATUS_STYLES[status] ?? "bg-muted text-muted-foreground",
      )}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
