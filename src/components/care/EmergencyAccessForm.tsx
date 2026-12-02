"use client";

import { useRouter } from "next/navigation";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import { requestEmergencyAccess } from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const GENERIC_FAIL = "No access could be granted";

const fieldClass =
  "h-11 w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]";

/**
 * Exact-MRN emergency access request (H27 / HC-08). No patient search or browse.
 */
export function EmergencyAccessForm() {
  const router = useRouter();
  const [mrn, setMrn] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedMrn = mrn.trim();
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 20) {
      setError("Reason must be at least 20 characters.");
      return;
    }
    if (!trimmedMrn) {
      setError(GENERIC_FAIL);
      return;
    }
    setBusy(true);
    try {
      const res = await requestEmergencyAccess({
        mrn: trimmedMrn,
        reason: trimmedReason,
      });
      router.push(`/care/patients/${res.patientId}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === "VALIDATION_FAILED") {
        setError("Reason must be at least 20 characters.");
      } else {
        // Wrong MRN, already on team, etc. — never hint whether the MRN exists (HC-08).
        setError(GENERIC_FAIL);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-2xl border border-[#FECACA] bg-white p-5 shadow-[0_12px_36px_-24px_rgba(185,28,28,0.25)] sm:p-6"
      data-testid="emergency-access-form"
    >
      <div className="flex items-start gap-3 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden />
        <p className="text-sm leading-relaxed text-[#7F1D1D]" data-testid="emergency-access-explainer">
          Emergency access is monitored and reviewed by the privacy officer. Enter the exact medical
          record number only — there is no patient search on this screen. Access lasts 30 minutes and
          every chart view is audited.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="emergency-mrn" className="text-[0.75rem] font-medium text-[#64748B]">
          Medical record number (exact)
        </Label>
        <Input
          id="emergency-mrn"
          data-testid="emergency-mrn"
          value={mrn}
          onChange={(e) => setMrn(e.target.value)}
          autoComplete="off"
          maxLength={32}
          className={fieldClass}
          placeholder="MRN-…"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="emergency-reason" className="text-[0.75rem] font-medium text-[#64748B]">
          Reason (≥ 20 characters)
        </Label>
        <textarea
          id="emergency-reason"
          data-testid="emergency-reason"
          className="min-h-[110px] w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0F172A] shadow-sm outline-none focus:border-[#0C5FFC] focus:ring-2 focus:ring-[#0C5FFC]/20"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
          placeholder="Describe why emergency access is required…"
        />
        <p className="text-xs text-[#64748B]" data-testid="emergency-reason-count">
          {reason.trim().length} / 20 minimum
        </p>
      </div>

      {error ? (
        <Alert variant="destructive" data-testid="emergency-access-error">
          {error}
        </Alert>
      ) : null}

      <Button
        type="submit"
        disabled={busy || reason.trim().length < 20 || !mrn.trim()}
        data-testid="emergency-access-submit"
        className="h-11 gap-2 rounded-[12px] bg-[#B91C1C] px-5 font-medium text-white hover:bg-[#991B1B]"
      >
        <AlertTriangle className="h-4 w-4" aria-hidden />
        {busy ? "Requesting…" : "Request emergency access"}
      </Button>
    </form>
  );
}
