# 07 — Security Acceptance Criteria & QA Attack Matrix

> **Week 2 status:** the case workflow and admin break-glass described here are **retired** ([10 §2](10-api-contract.md#2-retired-endpoints), ADR-006, ADR-007). The patterns (policy, 404/403, scoped queries, DTOs, audit, files) still apply; current endpoints and roles are in [healthcare/](healthcare/README.md). Keep this document as the Week 1 baseline.

Each criterion is:

1. an **automated test** in `tests/security/` that runs in CI, and
2. a **manual check** with evidence (request, response, screenshot) in [qa/test-log.md](qa/test-log.md).

A control is **accepted** only when the attack fails *and* the expected audit event is written.

> AC tests stay in CI as the platform baseline. Where an AC targeted a retired case endpoint, the test is re-pointed to the healthcare equivalent (e.g. AC-01 → patient chart/intake) and keeps its AC ID.

## Test fixtures

| Fixture | Purpose |
|---|---|
| Customer A, Customer B | Cross-customer isolation |
| Team T1 (assigned to A's case), Team T2 (not assigned) | Assignment isolation |
| Admin X | Admin restrictions and break-glass |
| Cases in each status, each with 1–2 documents | State machine and file tests |
| Canary values, e.g. `NID-CANARY-93827`, `canary.a@example.test` | Log-leakage detection |

## Attack matrix

| ID | Attack / misuse case | Expected result | Test file |
|---|---|---|---|
| AC-01 | Customer A requests `GET /api/cases/{B's case id}` **and** opens page `/cases/{B's case id}` | API 404 + `ACCESS_DENIED` audited; page shows Not Found with no case data in HTML/RSC payload | `idor.cases.test.ts` |
| AC-02 | Customer A lists cases and pages through all results | Only A's cases returned | `idor.cases.test.ts` |
| AC-03 | Customer A requests a download URL for B's document | 404 | `idor.documents.test.ts` |
| AC-04 | Team T2 opens a case assigned to T1 | 404 | `idor.cases.test.ts` |
| AC-05 | Customer PATCH with `role`, `ownerId`, `status` or `assignedToId` | 400 (unknown fields), nothing changed | `mass-assignment.test.ts` |
| AC-06 | Customer moves own case SUBMITTED → APPROVED | 403; `ACCESS_DENIED` audited | `status-abuse.test.ts` |
| AC-07 | Team member calls the assign endpoint for themselves | 403 | `privilege-escalation.test.ts` |
| AC-08 | Admin requests a document download URL without break-glass | 403 | `privilege-escalation.test.ts` |
| AC-09 | Admin changes own role / tries to delete or edit an audit event | 403 / no such endpoint; DB rejects UPDATE/DELETE | `privilege-escalation.test.ts` |
| AC-10 | Reuse a signed download URL after expiry | Denied by storage | `files.test.ts` |
| AC-11 | Upload `.exe` renamed `.pdf`; 25 MB file; 6th file; SVG with script | Rejected (415 / 413 / 409) with safe error | `upload-abuse.test.ts` |
| AC-12 | Filename `../../etc/passwd.pdf` | Stored under random key; name sanitised | `upload-abuse.test.ts` |
| AC-13 | Search captured logs for canary national IDs, emails, passwords, tokens, cookies | Zero matches | `log-leakage.test.ts` |
| AC-14 | Malformed JSON, invalid UUID, forced DB error | Error contract only; no stack, SQL or paths | `error-leakage.test.ts` |
| AC-15 | Use session cookie after logout or after expiry | 401 | `session.test.ts` |
| AC-16 | 20 failed logins in one minute | 429 after limit; generic message throughout | `session.test.ts` |
| AC-17 | Inspect client bundle, RSC payloads and network responses for secrets / unmasked data | None found | `bundle-leak.test.ts` + manual |
| AC-18 | Stored XSS in `reason` / notes | Rendered as text; CSP blocks inline script | Playwright `xss.spec.ts` |
| AC-19 | Commit a fake AWS key in a PR | CI fails (gitleaks) | CI evidence |
| AC-20 | Add a dependency with a known critical CVE | CI fails | CI evidence |
| AC-21 | Deactivated user keeps using an existing session | 401 | `session.test.ts` |
| AC-22 | Reveal national ID without a reason; then with a reason | 400; then value returned + `FIELD_REVEALED` with reason | `reveal.test.ts` |

## Given / When / Then format (example)

```gherkin
Scenario: AC-01 Customer cannot read another customer's case
  Given Customer A is logged in
  And Customer B owns case "case-B-1"
  When Customer A sends GET /api/cases/case-B-1
  Then the response status is 404
  And the response body does not contain any field of case-B-1
  And an audit event ACCESS_DENIED exists with actor A and resource case-B-1
```

## Severity rubric for findings

| Severity | Definition | Rule |
|---|---|---|
| Critical | Cross-user data access, auth bypass, secret exposure | Blocks demo and publishing |
| High | Privilege escalation, PII in logs, missing audit for sensitive action | Must fix this week |
| Medium | Missing rate limit, weak validation without proven impact | Fix or accept with ADR |
| Low | Hardening, header tweaks | Backlog |

**Regression rule:** every fix includes a test that would have caught it.
