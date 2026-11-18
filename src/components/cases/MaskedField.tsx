"use client";

import { useRef, useState } from "react";
import { RevealDialog, type RevealField } from "@/components/cases/RevealDialog";
import { Button } from "@/components/ui/button";

type MaskedFieldProps = {
  label: string;
  /** Exactly what the API returned — never re-masked client-side. */
  value: string;
  field: RevealField;
  canReveal: boolean;
  /** Required when canReveal — used for POST /cases/:id/reveal. */
  caseId?: string;
  /** Optional address object display when value is composite. */
  display?: string;
};

/**
 * Shows the API's masked (or city-only) value.
 * Reveal button only when allowedActions includes "reveal".
 */
export function MaskedField({
  label,
  value,
  field,
  canReveal,
  caseId,
  display,
}: MaskedFieldProps) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const shown = display ?? value;
  const showReveal = canReveal && typeof caseId === "string" && caseId.length > 0;

  return (
    <div
      className="space-y-1.5 rounded-xl bg-[var(--sf-surface)]/70 px-3 py-2.5"
      data-testid={`masked-field-${field}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[0.6875rem] font-normal uppercase tracking-wide text-[var(--sf-muted)] [font-family:var(--font-home-mono),ui-monospace,monospace]">
          {label}
        </p>
        {showReveal ? (
          <Button
            ref={btnRef}
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-[4px] border-[var(--sf-blue)] text-[var(--sf-blue)] hover:bg-white"
            data-testid={`reveal-${field}`}
            onClick={() => setOpen(true)}
          >
            Reveal
          </Button>
        ) : null}
      </div>
      <p className="font-mono text-sm text-[var(--sf-ink)]" data-testid={`masked-value-${field}`}>
        {shown}
      </p>

      {showReveal && caseId && open ? (
        <RevealDialog
          open={open}
          onClose={() => setOpen(false)}
          caseId={caseId}
          field={field}
          fieldLabel={label}
          returnFocusRef={btnRef}
        />
      ) : null}
    </div>
  );
}
