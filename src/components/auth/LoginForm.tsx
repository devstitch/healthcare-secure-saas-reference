"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, getMe, login } from "@/client/api";
import { homeForRole } from "@/client/session";
import { publishSessionEstablished } from "@/client/session-sync";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";
import { Login } from "@/shared/schemas";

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
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = Login.safeParse({ email, password });
    if (!parsed.success) {
      const pwdIssue = parsed.error.issues.find((i) => i.path[0] === "password");
      if (pwdIssue && password.length < 12) {
        toast({ variant: "error", message: "Password must be at least 12 characters" });
      } else {
        toast({
          variant: "error",
          message: "Enter a valid email and password (12–128 characters)",
        });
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
      const dest =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : homeForRole(me.role);
      router.push(dest);
      router.refresh();
    } catch (err) {
      setPassword("");
      if (err instanceof ApiError && err.status === 429) {
        toast({ variant: "error", message: rateLimitMessage(err.retryAfterSeconds) });
      } else {
        toast({ variant: "error", message: GENERIC_LOGIN_ERROR });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form method="post" onSubmit={onSubmit} className="space-y-4" noValidate>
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
