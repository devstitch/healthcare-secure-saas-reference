"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import {
  requestAppointment,
  VISIT_TYPE_OPTIONS,
} from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  patientId: string;
  /** Preferred clinician from a prior appointment (API requires clinicianId). */
  clinicianId: string | null;
};

export function RequestAppointmentForm({ patientId, clinicianId }: Props) {
  const router = useRouter();
  const [preferredAt, setPreferredAt] = useState("");
  const [visitType, setVisitType] = useState<string>(VISIT_TYPE_OPTIONS[1]!.value);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!clinicianId) {
    return (
      <Alert data-testid="request-need-clinician">
        Ask the front desk to schedule your first visit. After that you can request follow-ups here.
      </Alert>
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!preferredAt) {
      setError("Choose a preferred date and time");
      return;
    }
    setSubmitting(true);
    try {
      await requestAppointment({
        patientId,
        clinicianId: clinicianId!,
        scheduledAt: new Date(preferredAt).toISOString(),
        durationMin: 30,
        visitType,
      });
      router.refresh();
      setPreferredAt("");
    } catch (err) {
      setError(err instanceof ApiError ? "Could not submit the request." : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      method="post"
      onSubmit={onSubmit}
      className="space-y-4 rounded-xl border border-[var(--sf-border)] bg-white p-4"
      noValidate
      data-testid="request-appointment-form"
    >
      <h2 className="text-base font-semibold text-[var(--sf-ink)]">Request an appointment</h2>
      <p className="text-sm text-[var(--sf-muted)]">
        Choose a preferred time and visit category. Do not include clinical details here.
      </p>
      {error ? (
        <Alert variant="destructive" role="alert">
          {error}
        </Alert>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="appt-preferred">Preferred date &amp; time</Label>
        <Input
          id="appt-preferred"
          type="datetime-local"
          value={preferredAt}
          onChange={(e) => setPreferredAt(e.target.value)}
          data-testid="appt-preferred"
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="appt-visit-type">Visit category</Label>
        <select
          id="appt-visit-type"
          className="flex h-10 w-full rounded-md border border-[var(--sf-border)] bg-white px-3 text-sm"
          value={visitType}
          onChange={(e) => setVisitType(e.target.value)}
          data-testid="appt-visit-type"
        >
          {VISIT_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" disabled={submitting} data-testid="appt-request-submit">
        {submitting ? "Submitting…" : "Submit request"}
      </Button>
    </form>
  );
}
