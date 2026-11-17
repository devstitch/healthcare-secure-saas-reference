"use client";

import { useState, type FormEvent } from "react";
import { register } from "@/client/api";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";
import { Register } from "@/shared/schemas";

export const REGISTER_SUCCESS_MESSAGE =
  "If this email can be registered, you can now sign in";

export function RegisterForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = Register.safeParse({ email, password });
    if (!parsed.success) {
      if (password.length < 12) {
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
    <form method="post" onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="register-email">Email</Label>
        <Input
          id="register-email"
          name="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>

      <PasswordField
        id="register-password"
        name="password"
        label="Password"
        autoComplete="new-password"
        hint="12–128 characters"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />

      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
