import { cn } from "@/lib/utils";

function statusStyle(status: string): string {
  switch (status) {
    case "DRAFT":
      return "bg-slate-100 text-slate-600";
    case "SUBMITTED":
      return "bg-indigo-50 text-indigo-700";
    case "IN_REVIEW":
      return "bg-sky-50 text-sky-700";
    // Soft tint + medium weight; keep readable contrast on small text.
    case "INFO_REQUESTED":
      return "border border-amber-300/50 bg-amber-50 text-amber-700";
    case "APPROVED":
      return "bg-emerald-50 text-emerald-700";
    case "REJECTED":
      return "border border-destructive/30 bg-red-50 text-red-700";
    case "CLOSED":
      return "bg-slate-100 text-slate-600";
    default:
      return "bg-muted text-muted-foreground";
  }
}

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
        statusStyle(status),
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-50" aria-hidden />
      {status.replaceAll("_", " ")}
    </span>
  );
}
