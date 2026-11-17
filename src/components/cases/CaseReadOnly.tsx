import Link from "next/link";
import { CaseStatusBadge } from "@/components/cases/CaseStatusBadge";
import { Button } from "@/components/ui/button";
import type { CustomerCaseView } from "@/shared/types/dto";

/** Read-only case summary when `allowedActions` lacks `update` (H7-T5). */
export function CaseReadOnly({ caseData }: { caseData: CustomerCaseView }) {
  return (
    <div className="mx-auto max-w-xl space-y-4" data-testid="case-readonly">
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-semibold">Case</h1>
        <CaseStatusBadge status={caseData.status} />
      </div>
      <p className="text-sm text-muted-foreground">
        This case cannot be edited in its current state.
      </p>
      <dl className="space-y-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Full name</dt>
          <dd>{caseData.fullName}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Date of birth</dt>
          <dd>{caseData.dateOfBirth}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Phone</dt>
          <dd>{caseData.phone}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Address</dt>
          <dd>
            {caseData.address.line1}, {caseData.address.city}, {caseData.address.country}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">National ID</dt>
          <dd data-testid="national-id-mask">{caseData.nationalId}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Reason</dt>
          <dd>{caseData.reason}</dd>
        </div>
      </dl>
      <Button asChild variant="outline">
        <Link href={`/cases/${caseData.id}`}>Back to case</Link>
      </Button>
    </div>
  );
}
