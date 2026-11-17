import type { ApiError } from "@/client/api";

/** Map VALIDATION_FAILED field paths to form keys without echoing submitted values. */
export function fieldErrorsFromApi(error: ApiError): Record<string, string> {
  const out: Record<string, string> = {};
  if (error.code !== "VALIDATION_FAILED" || !error.fields) return out;
  for (const field of error.fields) {
    const key = field.path;
    if (!key || key in out) continue;
    out[key] = humanIssue(field.issue);
  }
  return out;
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
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "_form";
    if (key in out) continue;
    if (key === "phone" || key.startsWith("phone.")) {
      out.phone = "Enter a valid phone in E.164 format (e.g. +14155552671)";
    } else if (key === "dateOfBirth" || key.startsWith("dateOfBirth.")) {
      out.dateOfBirth = "Enter a valid date of birth (YYYY-MM-DD, age 18+)";
    } else if (key === "nationalId") {
      out.nationalId = "National ID must be 6–20 letters, digits, or hyphens";
    } else if (key.startsWith("address.")) {
      out[key] = "Check this address field";
    } else if (key === "fullName") {
      out.fullName = "Full name must be 2–100 characters";
    } else if (key === "reason") {
      out.reason = "Reason is required (up to 1000 characters)";
    } else {
      out[key] = "Check this field";
    }
  }
  return out;
}
