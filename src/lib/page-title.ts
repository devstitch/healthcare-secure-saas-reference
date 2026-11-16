/**
 * Safe document titles — never include names, emails, national IDs, or raw case UUIDs as the
 * primary human label. Product sections only.
 */
export function pageTitle(section: string): string {
  const clean = section.trim();
  return clean ? `${clean} · SecureFlow` : "SecureFlow";
}

/** Fixed titles used by case surfaces (H6-T4 / later case pages). */
export const CASE_PAGE_TITLES = {
  list: pageTitle("My cases"),
  detail: pageTitle("Case review"),
  review: pageTitle("Assigned cases"),
} as const;
