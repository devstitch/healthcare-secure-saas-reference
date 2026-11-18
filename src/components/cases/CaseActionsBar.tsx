"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  customerActionsFromAllowed,
  type CustomerDetailAction,
} from "@/components/cases/customer-actions";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CaseActionsBarProps = {
  caseId: string;
  allowedActions: string[];
  submitting?: boolean;
  uploading?: boolean;
  onSubmitConfirm: () => void;
  onRespond: () => void;
  /** Focus / open the DocumentUploader (H11). */
  onUploadClick?: () => void;
};

const primaryBtn =
  "rounded-[4px] bg-[linear-gradient(90deg,#0c5ffc_0%,#0c5ffc_60%,#15b9fe_100%)] text-white shadow-[0_4px_12px_-2px_rgba(12,95,252,0.35)] hover:opacity-95";
const outlineBtn =
  "rounded-[4px] border-[var(--sf-blue)] text-[var(--sf-blue)] hover:bg-[var(--sf-surface)]";

export function CaseActionsBar({
  caseId,
  allowedActions,
  submitting,
  uploading,
  onSubmitConfirm,
  onRespond,
  onUploadClick,
}: CaseActionsBarProps) {
  const actions = customerActionsFromAllowed(allowedActions);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const submitBtnRef = useRef<HTMLButtonElement>(null);

  if (actions.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2" data-testid="case-actions-bar">
      {actions.map((action) => (
        <ActionControl
          key={action}
          action={action}
          caseId={caseId}
          submitting={submitting}
          uploading={uploading}
          submitBtnRef={submitBtnRef}
          onSubmitClick={() => setConfirmOpen(true)}
          onRespond={onRespond}
          onUploadClick={onUploadClick}
        />
      ))}

      <Dialog
        open={confirmOpen}
        title="Submit case?"
        onClose={() => setConfirmOpen(false)}
        returnFocusRef={submitBtnRef}
      >
        <p className="mb-4 text-sm text-[var(--sf-muted)]">
          Submit this case for review? You will not be able to edit it until the team responds.
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            className={primaryBtn}
            disabled={submitting}
            onClick={() => {
              setConfirmOpen(false);
              onSubmitConfirm();
            }}
          >
            {submitting ? "Submitting…" : "Confirm submit"}
          </Button>
          <Button type="button" variant="outline" className={outlineBtn} onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

function ActionControl({
  action,
  caseId,
  submitting,
  uploading,
  submitBtnRef,
  onSubmitClick,
  onRespond,
  onUploadClick,
}: {
  action: CustomerDetailAction;
  caseId: string;
  submitting?: boolean;
  uploading?: boolean;
  submitBtnRef: React.RefObject<HTMLButtonElement | null>;
  onSubmitClick: () => void;
  onRespond: () => void;
  onUploadClick?: () => void;
}) {
  switch (action) {
    case "edit":
      return (
        <Button asChild variant="outline" size="sm" className={outlineBtn}>
          <Link href={`/cases/${caseId}/edit`}>Edit</Link>
        </Button>
      );
    case "upload":
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={outlineBtn}
          disabled={uploading}
          onClick={() => onUploadClick?.()}
        >
          {uploading ? "Uploading…" : "Upload"}
        </Button>
      );
    case "submit":
      return (
        <Button
          ref={submitBtnRef}
          type="button"
          size="sm"
          className={cn(primaryBtn)}
          disabled={submitting}
          onClick={onSubmitClick}
        >
          Submit
        </Button>
      );
    case "respond":
      return (
        <Button type="button" size="sm" className={primaryBtn} onClick={onRespond}>
          Respond
        </Button>
      );
    default:
      return null;
  }
}
