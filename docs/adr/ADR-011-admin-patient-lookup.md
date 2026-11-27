# ADR-011: Admin patient lookup and legal-hold flag in the admin patient ref

- Status: **Proposed** — pending architecture-review approval (Asad). Implemented on `FrontendDevelop` so the Week 2 gate can go green; revert this ADR's changes if rejected.
- Date: Week 2, Friday (2026-11-27)

## Context

Admins assign and remove care-team members (docs/healthcare/13 §1, `GET/POST /api/admin/care-team`) and set legal holds (`POST /api/admin/patients/[id]/legal-hold`). Both need the patient's internal `id`, but the contract gave admins no way to find it:

- The admin care-team UI called `POST /api/patients/search`, which docs/13 grants only to front desk, clinicians and the privacy officer. Every admin lookup returned 403, and the H30-T4 journey could not complete.
- The admin patient ref (`toAdminPatientRef`) returned `legalHold` so the UI can show the current hold, but docs/healthcare/02 §3 and J21-T8 allow admins **name + MRN only**.

## Decision

1. Add `POST /api/admin/patients/lookup` (ADMIN only), body `{ legalName, mrn }`, strict.
   - **POST, not GET**, so name and MRN never appear in a URL, access log or browser history (R13).
   - **Exact match only**: MRN exact and legal name case-insensitive exact. A miss returns 404 with no hint which part was wrong. No partial or fuzzy search, so it cannot be used to browse patients.
   - Response is the admin ref only: `id`, `legalName`, `mrn`, `legalHold`. No DOB, contact or clinical data (HC-07).
   - Audit: `PATIENT_SEARCHED` (keyed HMAC of the term, result count; never the term), plus `PHI_LISTED` for a hit, written before the response (R18). Default rate limit.
2. Allow the **legal-hold flag** (a boolean, no clinical content) in admin and privacy-officer patient refs. Recorded as a row in docs/healthcare/02 §3.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Let ADMIN call `/api/patients/search` | No new endpoint | Partial-name search returns many patients; broader than "minimum necessary" for assignment |
| `GET /api/admin/care-team?mrn=` | Reuses an endpoint | Puts the MRN in the URL (R13); mixes lookup with listing |
| Admin pastes the internal patient id | No contract change | Admins have no legitimate source for the id; unusable |
| Drop `legalHold` from the admin ref | Matches the old table | Admin sets holds but cannot see current state; must guess or call PO |

## Security consequences

- Better: admin flow works without widening admin access to patient search; lookups are audited and exact-match only.
- New risk: an admin who knows a name + MRN pair can confirm the patient exists. Same exposure as the existing care-team list; audited per request and visible to the privacy officer.
- Tests: `ADR011-T1..T6` in `tests/integration/adr011-admin-patient-lookup.test.ts` (exact match, wrong name → 404, non-admin → 403, unknown keys → 400, response keys, audit rows); J21-T8 updated to expect `legalHold`.

## Other consequences

- docs/healthcare/13 §1 gains one row; docs/healthcare/02 §3 gains one row.
