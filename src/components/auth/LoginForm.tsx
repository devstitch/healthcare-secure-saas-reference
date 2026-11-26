"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, getMe, login } from "@/client/api";
import { homeForRole } from "@/client/session";
import { publishSessionEstablished } from "@/client/session-sync";
import { authFieldClassName, authFormErrorClassName } from "@/components/auth/auth-styles";
import {
  authFieldErrorsFromZod,
  type AuthFieldErrors,
} from "@/components/auth/auth-validation";
import { AuthTransitionOverlay } from "@/components/auth/AuthTransitionOverlay";
import { FieldError } from "@/components/auth/FieldError";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Login } from "@/shared/schemas";
import { safeNextPath } from "@/shared/security/safe-next-path";

const GENERIC_LOGIN_ERROR = "Invalid email or password";

function rateLimitMessage(retryAfterSeconds?: number): string {
  const seconds = retryAfterSeconds ?? 60;
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many attempts, try again in ${minutes} minute${minutes === 1 ? "" : "s"}`;
}

type LoginFormProps = { nextPath?: string };

export function LoginForm({ nextPath }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function clearErrors() {
    setFieldErrors({});
    setFormError(null);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearErrors();

    const parsed = Login.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(authFieldErrorsFromZod(parsed.error));
      setPassword("");
      return;
    }

    setSubmitting(true);
    try {
      await login(parsed.data);
      try {
        const me = await getMe({ handleUnauthorized: false });
        publishSessionEstablished({
          id: me.id,
          role: me.role,
          displayName: me.displayName,
          email: me.email,
          idleTimeoutSeconds: me.idleTimeoutSeconds,
        });
        setPassword("");
        setEmail("");
        const dest = safeNextPath(nextPath) ?? homeForRole(me.role);
        router.push(dest);
        router.refresh();
      } catch (meErr) {
        // Workforce sessions are MFA-incomplete until /mfa; /api/me returns MFA_REQUIRED.
        if (meErr instanceof ApiError && meErr.code === "MFA_REQUIRED") {
          setPassword("");
          setEmail("");
          router.push("/mfa");
          router.refresh();
          return;
        }
        throw meErr;
      }
      // Keep overlay up until navigation unmounts this form.
    } catch (err) {
      setPassword("");
      if (err instanceof ApiError && err.status === 429) {
        setFormError(rateLimitMessage(err.retryAfterSeconds));
      } else {
        setFormError(GENERIC_LOGIN_ERROR);
      }
      setSubmitting(false);
    }
  }

  return (
    <>
    <AuthTransitionOverlay open={submitting} variant="signin" />
    <form method="post" onSubmit={onSubmit} className="space-y-5" noValidate>
      {formError ? (
        <p className={authFormErrorClassName()} role="alert">
          {formError}
        </p>
      ) : null}

      <div className="space-y-2">
        <Label
          htmlFor="login-email"
          className={cn(
            "text-[0.8125rem] font-medium text-[var(--sf-ink,#171b26)]",
            fieldErrors.email && "text-red-600",
          )}
        >
          Email
        </Label>
        <Input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email || formError) clearErrors();
          }}
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
          className={authFieldClassName(Boolean(fieldErrors.email))}
          required
        />
        <FieldError id="login-email-error" message={fieldErrors.email} />
      </div>

      <PasswordField
        id="login-password"
        name="password"
        label="Password"
        autoComplete="current-password"
        placeholder="Enter your password"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          if (fieldErrors.password || formError) clearErrors();
        }}
        error={fieldErrors.password}
        className={authFieldClassName(Boolean(fieldErrors.password))}
        required
      />

      <Button
        type="submit"
        className="mt-3 h-12 w-full rounded-lg bg-[var(--sf-blue,#0c5ffc)] text-[0.9375rem] font-medium text-white shadow-[0_8px_20px_-8px_rgba(12,95,252,0.55)] hover:opacity-95 focus-visible:ring-[var(--sf-blue,#0c5ffc)]"
        disabled={submitting}
      >
        {submitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
    </>
  );
}
