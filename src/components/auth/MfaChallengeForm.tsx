"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, getMe } from "@/client/api";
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
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const trimmed = code.trim();
    if (trimmed.length < 6) {
      setError("Enter the 6-digit code or a recovery code");
      return;
    }
    setSubmitting(true);
    try {
      await challengeMfa(trimmed);
      const me = await getMe({ handleUnauthorized: false });
      publishSessionEstablished({ id: me.id, role: me.role, email: me.email });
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
          Authentication code
        </Label>
        <Input
          id="mfa-code"
          name="code"
          inputMode="text"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className={authFieldClassName(Boolean(error))}
          placeholder="6-digit code or recovery code"
          data-testid="mfa-code"
        />
      </div>
      <Button type="submit" className="w-full" disabled={submitting} data-testid="mfa-submit">
        {submitting ? "Verifying…" : "Continue"}
      </Button>
    </form>
  );
}
