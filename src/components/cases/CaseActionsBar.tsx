"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  customerActionsFromAllowed,
  type CustomerDetailAction,
} from "@/components/cases/customer-actions";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/button";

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
        <p className="mb-4 text-sm">
          Submit this case for review? You will not be able to edit it until the team responds.
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            disabled={submitting}
            onClick={() => {
              setConfirmOpen(false);
              onSubmitConfirm();
            }}
          >
            {submitting ? "Submitting…" : "Confirm submit"}
          </Button>
          <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>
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
        <Button asChild variant="outline" size="sm">
          <Link href={`/cases/${caseId}/edit`}>Edit</Link>
        </Button>
      );
    case "upload":
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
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
          disabled={submitting}
          onClick={onSubmitClick}
        >
          Submit
        </Button>
      );
    case "respond":
      return (
        <Button type="button" size="sm" onClick={onRespond}>
          Respond
        </Button>
      );
    default:
      return null;
  }
}
