"use client";

import { useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import { stepUp } from "@/client/api/mfa";
import { authFieldClassName, authFormErrorClassName } from "@/components/auth/auth-styles";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type StepUpDialogProps = {
  open: boolean;
  title?: string;
  onClose: () => void;
  /** Called after a successful step-up; may retry the original action. */
  onSuccess: () => void | Promise<void>;
};

function rateLimitMessage(retryAfterSeconds?: number): string {
  const seconds = retryAfterSeconds ?? 60;
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many attempts, try again in ${minutes} minute${minutes === 1 ? "" : "s"}`;
}

/**
 * Password + TOTP re-auth before sensitive admin actions (H17 / HC-11).
 */
export function StepUpDialog({
  open,
  title = "Confirm it’s you",
  onClose,
  onSuccess,
}: StepUpDialogProps) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function reset() {
    setPassword("");
    setCode("");
    setError(null);
    setSubmitting(false);
  }

  function handleClose() {
    reset();
    onClose();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!password || code.trim().length < 6) {
      setError("Enter your password and authenticator code");
      return;
    }
    setSubmitting(true);
    try {
      await stepUp({ password, code: code.trim() });
      reset();
      await onSuccess();
    } catch (err) {
      setPassword("");
      setCode("");
      if (err instanceof ApiError && err.status === 429) {
        setError(rateLimitMessage(err.retryAfterSeconds));
      } else {
        setError("Could not verify. Check password and code.");
      }
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} title={title} onClose={handleClose}>
      <form method="post" onSubmit={onSubmit} className="space-y-4" noValidate data-testid="step-up-dialog">
        <p className="text-sm text-[var(--sf-muted,#5b6475)]">
          This action needs a fresh password and authenticator code.
        </p>
        {error ? (
          <p className={authFormErrorClassName()} role="alert">
            {error}
          </p>
        ) : null}
        <PasswordField
          id="step-up-password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={authFieldClassName(Boolean(error))}
          autoComplete="current-password"
          data-testid="step-up-password"
        />
        <div className="space-y-2">
          <Label htmlFor="step-up-code" className="text-[0.8125rem] font-medium">
            Authenticator code
          </Label>
          <Input
            id="step-up-code"
            inputMode="numeric"
            autoComplete="one-time-code"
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
            placeholder="000000"
            data-testid="step-up-code"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={submitting} data-testid="step-up-submit">
            {submitting ? "Verifying…" : "Confirm"}
          </Button>
          <Button type="button" variant="outline" disabled={submitting} onClick={handleClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
