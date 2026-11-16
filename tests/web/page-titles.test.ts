import { describe, expect, it } from "vitest";
import { CASE_PAGE_TITLES, pageTitle } from "@/lib/page-title";

/** Fixtures that must never appear in document.title (H6-T4). */
const PII_FIXTURES = [
  "Ada Lovelace",
  "customer.a@example.test",
  "1234567890123",
  "case-B-1-owner-name",
];

describe("H6 page titles", () => {
  it("H6-T4 document.title on case pages contains no name/email/ID (assert against fixtures)", () => {
    const titles = [
      CASE_PAGE_TITLES.list,
      CASE_PAGE_TITLES.detail,
      CASE_PAGE_TITLES.review,
      pageTitle("Case review"),
    ];

    expect(CASE_PAGE_TITLES.detail).toBe("Case review · SecureFlow");

    for (const title of titles) {
      for (const pii of PII_FIXTURES) {
        expect(title.toLowerCase()).not.toContain(pii.toLowerCase());
      }
      // No raw email shape / long digit runs in titles we ship.
      expect(title).not.toMatch(/@/);
      expect(title).not.toMatch(/\d{6,}/);
    }
  });
});
