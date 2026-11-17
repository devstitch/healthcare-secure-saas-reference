"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, getMe, login } from "@/client/api";
import { homeForRole } from "@/client/session";
import { publishSessionEstablished } from "@/client/session-sync";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordField } from "@/components/auth/PasswordField";
import { Login } from "@/shared/schemas";

const GENERIC_LOGIN_ERROR = "Invalid email or password";

function rateLimitMessage(retryAfterSeconds?: number): string {
  const seconds = retryAfterSeconds ?? 60;
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many attempts, try again in ${minutes} minutes`;
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [clientHint, setClientHint] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setClientHint(null);

    const parsed = Login.safeParse({ email, password });
    if (!parsed.success) {
      const pwdIssue = parsed.error.issues.find((i) => i.path[0] === "password");
      if (pwdIssue && password.length < 12) {
        setClientHint("Password must be at least 12 characters");
      } else {
        setClientHint("Enter a valid email and password (12–128 characters)");
      }
      setPassword("");
      return;
    }

    setSubmitting(true);
    try {
      await login(parsed.data);
      const me = await getMe({ handleUnauthorized: false });
      publishSessionEstablished({ id: me.id, role: me.role, email: me.email });
      setPassword("");
      setEmail("");
      router.push(homeForRole(me.role));
      router.refresh();
    } catch (err) {
      setPassword("");
      if (err instanceof ApiError && err.status === 429) {
        setError(rateLimitMessage(err.retryAfterSeconds));
      } else {
        setError(GENERIC_LOGIN_ERROR);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form method="post" onSubmit={onSubmit} className="space-y-4" noValidate>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
      {clientHint ? <Alert>{clientHint}</Alert> : null}

      <div className="space-y-2">
        <Label htmlFor="login-email">Email</Label>
        <Input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>

      <PasswordField
        id="login-password"
        name="password"
        label="Password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />

      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
