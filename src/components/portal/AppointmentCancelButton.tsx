"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ApiError } from "@/client/api";
import { transitionAppointment } from "@/client/api/healthcare";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";

type Props = {
  appointmentId: string;
  disabled?: boolean;
};

/** Cancel with confirmation; disables after submit (H18-T4). */
export function AppointmentCancelButton({ appointmentId, disabled }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  async function confirmCancel() {
    if (submitting || done) return;
    setSubmitting(true);
    setError(null);
    try {
      await transitionAppointment(appointmentId, { action: "CANCEL" });
      setDone(true);
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? "Could not cancel this appointment." : "Something went wrong");
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button
        ref={triggerRef}
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || done || submitting}
        data-testid="appointment-cancel"
        onClick={() => setOpen(true)}
      >
        {done ? "Cancelled" : "Cancel"}
      </Button>
      <Dialog
        open={open}
        title="Cancel appointment?"
        onClose={() => {
          if (!submitting) setOpen(false);
        }}
        returnFocusRef={triggerRef}
      >
        <p className="mb-4 text-sm text-[var(--sf-muted)]">
          This cannot be undone from the portal. Front desk can help if you need a new time.
        </p>
        {error ? (
          <p className="mb-3 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={submitting || done}
            data-testid="appointment-cancel-confirm"
            onClick={() => void confirmCancel()}
          >
            {submitting ? "Cancelling…" : "Confirm cancel"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={() => setOpen(false)}
          >
            Keep appointment
          </Button>
        </div>
      </Dialog>
    </>
  );
}
