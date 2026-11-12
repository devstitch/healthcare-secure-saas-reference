# 07 — Security Acceptance Criteria & QA Attack Matrix

> AC-23 and AC-24 were added with [ADR-005](adr/ADR-005-nextjs-fullstack-supabase.md) (Proposed) for the Next.js + Supabase architecture — QA Lead to confirm.

**Owner:** QA Lead · **Inputs:** [05 threat model](05-threat-model.md), [06 access control](06-access-control.md), [09 security approach](09-security-approach.md)

Each criterion is:

1. an **automated test** in `tests/security/` that runs in CI, and
2. a **manual check** with evidence (request, response, screenshot) in [qa/test-log.md](qa/test-log.md).

A control is **accepted** only when the attack fails *and* the expected audit event is written.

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
| AC-01 | Customer A requests `GET /cases/{B's case id}` | 404; `ACCESS_DENIED` audited | `idor.cases.test.ts` |
| AC-02 | Customer A lists cases and pages through all results | Only A's cases returned | `idor.cases.test.ts` |
| AC-03 | Customer A requests a download URL for B's document | 404 | `idor.documents.test.ts` |
| AC-04 | Team T2 opens a case assigned to T1 | 404 | `idor.cases.test.ts` |
| AC-05 | Customer PATCH with `role`, `ownerId`, `status` or `assignedToId` | 400 (unknown fields), nothing changed | `mass-assignment.test.ts` |
| AC-06 | Customer moves own case SUBMITTED → APPROVED | 403; `ACCESS_DENIED` audited | `status-abuse.test.ts` |
| AC-07 | Team member calls the assign endpoint for themselves | 403 | `privilege-escalation.test.ts` |
| AC-08 | Admin requests a document download URL without break-glass | 403 | `privilege-escalation.test.ts` |
| AC-09 | Admin changes own role / tries to delete or edit an audit event | 403 / no such endpoint; DB rejects UPDATE/DELETE even with the service-role key | `privilege-escalation.test.ts` |
| AC-10 | Reuse a signed download URL after expiry | Denied by storage | `files.test.ts` |
| AC-11 | Upload `.exe` renamed `.pdf`; 25 MB file; 6th file; SVG with script | Rejected (415 / 413 / 409) with safe error | `upload-abuse.test.ts` |
| AC-12 | Filename `../../etc/passwd.pdf` | Stored under random key; name sanitised | `upload-abuse.test.ts` |
| AC-13 | Search captured logs for canary national IDs, emails, passwords, tokens, cookies | Zero matches | `log-leakage.test.ts` |
| AC-14 | Malformed JSON, invalid UUID, forced DB error | Error contract only; no stack, SQL or paths | `error-leakage.test.ts` |
| AC-15 | Replay the Supabase auth cookies after logout or after expiry | 401 | `session.test.ts` |
| AC-16 | 20 failed logins in one minute (via `/api/auth/login`, and directly against Supabase Auth) | 429 after limit; generic message throughout | `session.test.ts` |
| AC-17 | Inspect frontend bundle and network responses for secrets / unmasked data (incl. Supabase secret key, `sb_secret_` / service-role JWT, Supabase URL, `SUPABASE_*` env names) | None found | `bundle-leak.test.ts` + manual |
| AC-18 | Stored XSS in `reason` / notes | Rendered as text; CSP blocks inline script | Playwright `xss.spec.ts` |
| AC-19 | Commit a fake AWS key in a PR | CI fails (gitleaks) | CI evidence |
| AC-20 | Add a dependency with a known critical CVE | CI fails | CI evidence |
| AC-21 | Deactivated user keeps using an existing session | 401 | `session.test.ts` |
| AC-22 | Reveal national ID without a reason; then with a reason | 400; then value returned + `FIELD_REVEALED` with reason | `reveal.test.ts` |
| AC-23 | Customer A and Team T2 take their own access token and call Supabase REST / RPC / Storage directly: read B's or unassigned cases; select `phone`, `address`, `national_id_enc`; read `case_notes`, `audit_events`, other `profiles`; insert/update/delete any row; call a write RPC; list or download from the bucket | Only rows the policy allows, only non-sensitive columns; every write, RPC call and storage call denied | `supabase-direct.test.ts` |
| AC-24 | Structural bypasses: a `route.ts` export not built with `defineRoute()` or not in docs/10; any `"use server"`; any public table with RLS disabled; any function executable by `anon`/`authenticated` that writes; request with a forged `x-middleware-subrequest` header | Test / CI fails; forged header changes nothing (handler still returns 401) | `route-inventory.test.ts`, `db-hardening.test.ts` |

## Given / When / Then format (example)

```gherkin
Scenario: AC-01 Customer cannot read another customer's case
  Given Customer A is logged in
  And Customer B owns case "case-B-1"
  When Customer A sends GET /cases/case-B-1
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
