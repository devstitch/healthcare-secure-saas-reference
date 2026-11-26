"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError, getMe } from "@/client/api";
import { enrollMfa, verifyMfaEnrollment } from "@/client/api/mfa";
import { homeForRole } from "@/client/session";
import { publishSessionEstablished } from "@/client/session-sync";
import { authFieldClassName, authFormErrorClassName } from "@/components/auth/auth-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function secretFromOtpauth(uri: string): string | null {
  try {
    return new URL(uri).searchParams.get("secret");
  } catch {
    return null;
  }
}

type Step = "loading" | "setup" | "recovery" | "done";

export function MfaEnrollForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("loading");
  const [manualKey, setManualKey] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedConfirm, setSavedConfirm] = useState(false);

  const startEnroll = useCallback(async () => {
    setError(null);
    try {
      const out = await enrollMfa();
      setManualKey(secretFromOtpauth(out.otpauthUri));
      setRecoveryCodes(out.recoveryCodes);
      setStep("setup");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start MFA enrolment");
      setStep("setup");
    }
  }, []);

  useEffect(() => {
    void startEnroll();
  }, [startEnroll]);

  async function onVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const trimmed = code.trim();
    if (trimmed.length < 6) {
      setError("Enter the 6-digit code from your authenticator app");
      return;
    }
    setSubmitting(true);
    try {
      await verifyMfaEnrollment(trimmed);
      setCode("");
      setStep("recovery");
    } catch {
      setCode("");
      setError("Invalid code. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function onContinue() {
    if (!savedConfirm) {
      setError("Confirm you have saved your recovery codes");
      return;
    }
    // Clear recovery codes from component state before leaving (H17-T3).
    setRecoveryCodes([]);
    setManualKey(null);
    setStep("done");
    const me = await getMe({ handleUnauthorized: false });
    publishSessionEstablished({ id: me.id, role: me.role, email: me.email });
    router.push(homeForRole(me.role));
    router.refresh();
  }

  if (step === "loading") {
    return <p className="text-sm text-[var(--sf-muted,#5b6475)]">Preparing enrolment…</p>;
  }

  if (step === "recovery") {
    return (
      <div className="space-y-5" data-testid="mfa-recovery-step">
        {error ? (
          <p className={authFormErrorClassName()} role="alert">
            {error}
          </p>
        ) : null}
        <p className="text-sm text-[var(--sf-ink,#171b26)]">
          Save these recovery codes now. They are shown once and cannot be retrieved later.
        </p>
        <ul
          className="grid grid-cols-1 gap-1 rounded-xl border border-[var(--sf-border,#e5e7eb)] bg-slate-50 p-3 font-mono text-xs"
          data-testid="mfa-recovery-codes"
        >
          {recoveryCodes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <label className="flex items-start gap-2 text-sm text-[var(--sf-ink,#171b26)]">
          <input
            type="checkbox"
            checked={savedConfirm}
            onChange={(e) => {
              setSavedConfirm(e.target.checked);
              setError(null);
            }}
            data-testid="mfa-recovery-confirm"
            className="mt-1"
          />
          I have saved these recovery codes
        </label>
        <Button type="button" className="w-full" onClick={() => void onContinue()} data-testid="mfa-recovery-continue">
          Continue to workspace
        </Button>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={onVerify} className="space-y-5" noValidate data-testid="mfa-enroll-form">
      {error ? (
        <p className={authFormErrorClassName()} role="alert">
          {error}
        </p>
      ) : null}
      <div className="space-y-2">
        <p className="text-sm text-[var(--sf-ink,#171b26)]">
          Add this key in your authenticator app, then enter the 6-digit code.
        </p>
        {manualKey ? (
          <p
            className="break-all rounded-xl border border-[var(--sf-border,#e5e7eb)] bg-slate-50 px-3 py-2 font-mono text-sm"
            data-testid="mfa-manual-key"
          >
            {manualKey}
          </p>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="mfa-enroll-code" className="text-[0.8125rem] font-medium">
          Verification code
        </Label>
        <Input
          id="mfa-enroll-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className={authFieldClassName(Boolean(error))}
          placeholder="000000"
          data-testid="mfa-enroll-code"
        />
      </div>
      <Button type="submit" className="w-full" disabled={submitting} data-testid="mfa-enroll-submit">
        {submitting ? "Verifying…" : "Verify and enable"}
      </Button>
    </form>
  );
}
