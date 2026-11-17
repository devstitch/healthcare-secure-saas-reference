/** Format reveal API value for display — never logged. */
export function formatRevealValue(value: string | Record<string, string>): string {
  if (typeof value === "string") return value;
  const line1 = typeof value.line1 === "string" ? value.line1 : "";
  const city = typeof value.city === "string" ? value.city : "";
  const country = typeof value.country === "string" ? value.country : "";
  return [line1, city, country].filter((p) => p.length > 0).join(", ");
}

export const REVEAL_VISIBLE_SECONDS = 30;

export const REVEAL_LIMIT_MESSAGE = "Reveal limit reached";
export const REVEAL_GENERIC_ERROR = "Something went wrong";
export const REVEAL_AUDIT_NOTICE =
  "This reveal is audited. Only request access when you need it for your review.";
