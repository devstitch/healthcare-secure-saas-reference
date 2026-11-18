import type { ZodError } from "zod";

export type AuthFieldErrors = {
  email?: string;
  password?: string;
};

/** Map Zod Login/Register issues to friendly per-field messages. */
export function authFieldErrorsFromZod(error: ZodError): AuthFieldErrors {
  const out: AuthFieldErrors = {};

  for (const issue of error.issues) {
    const key = issue.path[0];
    if (key !== "email" && key !== "password") continue;
    if (out[key]) continue;

    if (key === "email") {
      out.email = "Enter a valid email address";
      continue;
    }

    if (issue.code === "too_small") {
      out.password = "Password must be at least 12 characters";
    } else if (issue.code === "too_big") {
      out.password = "Password must be at most 128 characters";
    } else {
      out.password = "Enter a password between 12 and 128 characters";
    }
  }

  return out;
}
