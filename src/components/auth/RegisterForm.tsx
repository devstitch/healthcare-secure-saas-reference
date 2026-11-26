"use client";

import { useState, type FormEvent } from "react";
import { register } from "@/client/api";
import { authFieldClassName } from "@/components/auth/auth-styles";
import {
  authFieldErrorsFromZod,
  type AuthFieldErrors,
} from "@/components/auth/auth-validation";
import { FieldError } from "@/components/auth/FieldError";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { Register } from "@/shared/schemas";

export const REGISTER_SUCCESS_MESSAGE =
  "If this email can be registered, you can now sign in";

export function RegisterForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  function clearFieldErrors() {
    setFieldErrors({});
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearFieldErrors();

    const parsed = Register.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(authFieldErrorsFromZod(parsed.error));
      setPassword("");
      return;
    }

    setSubmitting(true);
    try {
      await register(parsed.data);
    } catch {
      // Still show the generic success message — never reveal whether the email exists.
    } finally {
      setPassword("");
      setEmail("");
      toast({ message: REGISTER_SUCCESS_MESSAGE });
      setSubmitting(false);
    }
  }

  return (
    <form method="post" onSubmit={onSubmit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <Label
          htmlFor="register-email"
          className={cn(
            "text-[0.8125rem] font-medium text-[var(--sf-ink,#171b26)]",
            fieldErrors.email && "text-red-600",
          )}
        >
          Email
        </Label>
        <Input
          id="register-email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email) clearFieldErrors();
          }}
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
          className={authFieldClassName(Boolean(fieldErrors.email))}
          required
        />
        <FieldError id="register-email-error" message={fieldErrors.email} />
      </div>

      <PasswordField
        id="register-password"
        name="password"
        label="Password"
        autoComplete="new-password"
        placeholder="Create a password"
        hint=""
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          if (fieldErrors.password) clearFieldErrors();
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
        {submitting ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
