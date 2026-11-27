"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import { requestEmergencyAccess } from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const GENERIC_FAIL = "No access could be granted";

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
      className="space-y-4 rounded-xl border border-[var(--sf-border)] bg-white p-4"
      data-testid="emergency-access-form"
    >
      <Alert data-testid="emergency-access-explainer">
        Emergency access is monitored and reviewed by the privacy officer. Enter the exact medical
        record number only — there is no patient search on this screen. Access lasts 30 minutes and
        every chart view is audited.
      </Alert>

      <div className="space-y-1">
        <Label htmlFor="emergency-mrn">Medical record number (exact)</Label>
        <Input
          id="emergency-mrn"
          data-testid="emergency-mrn"
          value={mrn}
          onChange={(e) => setMrn(e.target.value)}
          autoComplete="off"
          maxLength={32}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="emergency-reason">Reason (≥ 20 characters)</Label>
        <textarea
          id="emergency-reason"
          data-testid="emergency-reason"
          className="min-h-[96px] w-full rounded-md border border-[var(--sf-border)] px-3 py-2 text-sm"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
        />
        <p className="text-xs text-[var(--sf-muted)]" data-testid="emergency-reason-count">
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
      >
        {busy ? "Requesting…" : "Request emergency access"}
      </Button>
    </form>
  );
}
