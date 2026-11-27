"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, getMe, sessionFromMe } from "@/client/api";
import { challengeMfa } from "@/client/api/mfa";
import { homeForRole } from "@/client/session";
import { publishSessionEstablished } from "@/client/session-sync";
import { authFieldClassName, authFormErrorClassName } from "@/components/auth/auth-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function rateLimitMessage(retryAfterSeconds?: number): string {
  const seconds = retryAfterSeconds ?? 60;
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many attempts, try again in ${minutes} minute${minutes === 1 ? "" : "s"}`;
}

export function MfaChallengeForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const trimmed = code.trim().replace(/\s+/g, "");
    if (trimmed.length < 6) {
      setError(
        useRecovery
          ? "Enter a recovery code"
          : "Enter the 6-digit code or a recovery code",
      );
      return;
    }
    setSubmitting(true);
    try {
      await challengeMfa(trimmed);
      const me = await getMe({ handleUnauthorized: false });
      publishSessionEstablished(sessionFromMe(me));
      setCode("");
      router.push(homeForRole(me.role));
      router.refresh();
    } catch (err) {
      setCode("");
      if (err instanceof ApiError && err.status === 429) {
        setError(rateLimitMessage(err.retryAfterSeconds));
      } else {
        setError("Invalid code. Try again.");
      }
      setSubmitting(false);
    }
  }

  return (
    <form method="post" onSubmit={onSubmit} className="space-y-5" noValidate data-testid="mfa-challenge-form">
      {error ? (
        <p className={authFormErrorClassName()} role="alert">
          {error}
        </p>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="mfa-code" className="text-[0.8125rem] font-medium text-[var(--sf-ink,#171b26)]">
          {useRecovery ? "Recovery code" : "Authentication code"}
        </Label>
        <Input
          id="mfa-code"
          name="code"
          inputMode={useRecovery ? "text" : "numeric"}
          autoComplete="one-time-code"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text").replace(/\s+/g, "");
            if (text) {
              e.preventDefault();
              setCode(text);
            }
          }}
          className={authFieldClassName(Boolean(error))}
          placeholder={useRecovery ? "Paste recovery code" : "000000"}
          data-testid="mfa-code"
        />
      </div>
      <button
        type="button"
        className="text-sm font-medium text-[var(--sf-blue,#0c5ffc)] underline-offset-4 hover:underline"
        onClick={() => {
          setUseRecovery((v) => !v);
          setCode("");
          setError(null);
        }}
        data-testid="mfa-toggle-recovery"
      >
        {useRecovery ? "Use authenticator code instead" : "Use a recovery code"}
      </button>
      <Button type="submit" className="w-full" disabled={submitting} data-testid="mfa-submit">
        {submitting ? "Verifying…" : "Continue"}
      </Button>
    </form>
  );
}
