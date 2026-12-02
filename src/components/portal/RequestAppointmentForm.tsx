"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Send, Stethoscope } from "lucide-react";
import { ApiError } from "@/client/api";
import { requestAppointment, VISIT_TYPE_OPTIONS } from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  patientId: string;
  /** Preferred clinician from a prior appointment (API requires clinicianId). */
  clinicianId: string | null;
};

const fieldClass =
  "h-11 w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]";

export function RequestAppointmentForm({ patientId, clinicianId }: Props) {
  const router = useRouter();
  const [preferredAt, setPreferredAt] = useState("");
  const [visitType, setVisitType] = useState<string>(VISIT_TYPE_OPTIONS[1]!.value);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!clinicianId) {
    return (
      <Alert
        data-testid="request-need-clinician"
        className="rounded-2xl border border-[#E6EAF2] bg-white shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]"
      >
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
      className="overflow-hidden rounded-2xl border border-[#E6EAF2] bg-[linear-gradient(105deg,#ffffff_0%,#ffffff_58%,#eef5ff_100%)] shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]"
      noValidate
      data-testid="request-appointment-form"
    >
      <div className="grid items-center gap-4 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(180px,0.65fr)]">
        {/* Left: copy + fields + submit */}
        <div className="min-w-0 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Request an appointment</h2>
            <p className="mt-1 max-w-lg text-sm leading-relaxed text-[#64748B]">
              Choose a preferred time and visit category. Do not include clinical details here.
            </p>
          </div>

          {error ? (
            <Alert variant="destructive" role="alert">
              {error}
            </Alert>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="appt-preferred" className="text-[0.75rem] font-medium text-[#64748B]">
                Preferred date &amp; time
              </Label>
              <Input
                id="appt-preferred"
                type="datetime-local"
                value={preferredAt}
                onChange={(e) => setPreferredAt(e.target.value)}
                data-testid="appt-preferred"
                required
                className={fieldClass}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="appt-visit-type" className="text-[0.75rem] font-medium text-[#64748B]">
                Visit category
              </Label>
              <div className="relative">
                <Stethoscope
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0C5FFC]"
                  aria-hidden
                />
                <select
                  id="appt-visit-type"
                  className={`${fieldClass} appearance-none pl-9 pr-8`}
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
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[#94A3B8]"
                >
                  ▾
                </span>
              </div>
            </div>
          </div>

          <Button
            type="submit"
            disabled={submitting}
            data-testid="appt-request-submit"
            className="h-11 gap-2 rounded-[12px] bg-[#0C5FFC] px-5 font-medium text-white hover:bg-[#0A54E0]"
          >
            <Send className="h-4 w-4" aria-hidden />
            {submitting ? "Submitting…" : "Submit request"}
          </Button>
        </div>

        {/* Right: illustration parallel to the form (reference layout) */}
        <div
          aria-hidden
          className="relative mx-auto hidden h-44 w-full max-w-[15rem] lg:block xl:h-52"
        >
          <div className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(12,95,252,0.18)_0%,transparent_70%)]" />
          <Image
            src="/images/Appointment_calendar.png"
            alt=""
            fill
            sizes="240px"
            className="object-contain object-center drop-shadow-sm"
            priority={false}
          />
        </div>
      </div>
    </form>
  );
}
