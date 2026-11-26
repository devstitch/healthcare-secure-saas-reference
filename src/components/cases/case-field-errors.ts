import type { ApiError } from "@/client/api";

/** Map VALIDATION_FAILED field paths to form keys without echoing submitted values. */
export function fieldErrorsFromApi(error: ApiError): Record<string, string> {
  const out = new Map<string, string>();
  if (error.code !== "VALIDATION_FAILED" || !error.fields) {
    return Object.fromEntries(out);
  }
  for (const field of error.fields) {
    const key = field.path;
    if (!key || out.has(key)) continue;
    out.set(key, humanIssue(field.issue));
  }
  return Object.fromEntries(out);
}

function humanIssue(issue: string): string {
  switch (issue) {
    case "invalid_e164":
    case "invalid_format":
      return "Enter a valid phone number";
    case "invalid_date":
    case "future_date":
    case "underage":
    case "implausible_age":
      return "Enter a valid date of birth (age 18+)";
    case "invalid_national_id":
      return "Enter a valid national ID";
    case "invalid_country":
      return "Use a 2-letter country code";
    default:
      return "Check this field";
  }
}

export function clientHintsFromZod(
  issues: { path: (string | number)[]; message: string }[],
): Record<string, string> {
  const out = new Map<string, string>();
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "_form";
    if (out.has(key)) continue;
    if (key === "phone" || key.startsWith("phone.")) {
      out.set("phone", "Enter a valid phone in E.164 format (e.g. +14155552671)");
    } else if (key === "dateOfBirth" || key.startsWith("dateOfBirth.")) {
      out.set("dateOfBirth", "Enter a valid date of birth (YYYY-MM-DD, age 18+)");
    } else if (key === "nationalId") {
      out.set("nationalId", "National ID must be 6–20 letters, digits, or hyphens");
    } else if (key.startsWith("address.")) {
      out.set(key, "Check this address field");
    } else if (key === "fullName") {
      out.set("fullName", "Full name must be 2–100 characters");
    } else if (key === "reason") {
      out.set("reason", "Reason is required (up to 1000 characters)");
    } else {
      out.set(key, "Check this field");
    }
  }
  return Object.fromEntries(out);
}
