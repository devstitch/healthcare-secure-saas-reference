import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  SUBMITTED: "bg-indigo-50 text-indigo-700",
  IN_REVIEW: "bg-sky-50 text-sky-700",
  // Soft tint + medium weight; keep readable contrast on small text.
  INFO_REQUESTED: "border border-amber-300/50 bg-amber-50 text-amber-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "border border-destructive/30 bg-red-50 text-red-700",
  CLOSED: "bg-slate-100 text-slate-600",
};

/** `testId` defaults to "status-badge" (the case's current status); the timeline uses its own. */
export function CaseStatusBadge({
  status,
  testId = "status-badge",
}: {
  status: string;
  testId?: string;
}) {
  return (
    <span
      data-testid={testId}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        STATUS_STYLES[status] ?? "bg-muted text-muted-foreground",
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-50" aria-hidden />
      {status.replaceAll("_", " ")}
    </span>
  );
}
