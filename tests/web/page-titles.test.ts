import { describe, expect, it } from "vitest";
import { HEALTHCARE_PAGE_TITLES, pageTitle } from "@/lib/page-title";

/** Seeded fixtures that must never appear in document.title (H16-T3 / HC-25). */
const PHI_FIXTURES = [
  "Ada Lovelace",
  "PHI-CANARY-NAME",
  "patient.a@example.test",
  "MRN-TEST-000001",
  "MRN-CANARY-000001",
  "1990-01-15",
];

describe("H16 page titles", () => {
  it("H16-T3 (HC-25) document.title for every screen contains no seeded name, DOB or MRN", () => {
    const titles = [
      ...Object.values(HEALTHCARE_PAGE_TITLES),
      pageTitle("Patient chart"),
      pageTitle("Intake review"),
      pageTitle("Patient"),
    ];

    expect(HEALTHCARE_PAGE_TITLES.chart).toBe("Patient chart · SecureFlow");
    expect(HEALTHCARE_PAGE_TITLES.portal).toBe("My care · SecureFlow");

    for (const title of titles) {
      for (const phi of PHI_FIXTURES) {
        expect(title.toLowerCase()).not.toContain(phi.toLowerCase());
      }
      expect(title).not.toMatch(/@/);
      expect(title).not.toMatch(/MRN/i);
      expect(title).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    }
  });
});
