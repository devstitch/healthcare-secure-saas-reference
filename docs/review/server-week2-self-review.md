# Server Week 2 self-review (J16–J30) — per phase

Owner: Junaid · Branch: `BackendDevelop` · Updated 2026-11-26 after review round 1
(`J16-J30-review.md`, `week2-final-healthcare-audit.md`, `week2-safeguards-audit.md`).

The first version of this file marked every rule "Pass". The round-1 review showed that was
wrong (FH-01..FH-07 were real failures of R5, R18, R23 and the retired-endpoint rule). This
version records what each phase built, its named tests, the review findings and their fixes,
and what is still open. Named tests: **100/100 present** (75 before; 25 added in
`tests/integration/j21-j30-named.test.ts`).

| Phase | Built | Named tests | Review findings → fix | Open |
|---|---|---|---|---|
| J16 data model, migrations, seed | 9 migrations, grants, intake trigger, partial index; seed | T1–T7 ✅ | F-23/F-24 seed guards + real ciphertext. FH-10/FH-20: seed now writes real objects (true SHA-256), notes + amendment, PT-B appointment/intake/shared doc. FH-24: no Week 1 `Case` rows seeded | — |
| J17 config, keyring, TLS | keyring, HMAC key, prod TLS boot checks | T1–T7 ✅ | FH-07: Dockerfile build env passes the prod checks (keyring, HMAC, `sslmode=verify-full`, https S3) | prod-mode boot only unit-tested |
| J18 MFA, step-up, timeouts | TOTP, recovery codes, step-up 5 min, idle 15/30 | T1–T7 ✅ + **T8** | FH-13: enrolment marks the current session MFA-complete (no re-login) | — |
| J19 policy v2 + DTOs | `canHealth`, role views | T1–T8 ✅ | FH-01: Week 1 `case:read`/`listWhereFor` no longer give FD/AD/PO all cases. FH-04: `document:list` rule | — |
| J20 audit v2 + chain | hash chain, verify, search HMAC | T1–T8 ✅ | FH-05: `withApi` audits every 403/404 exactly once (request-scoped) | — |
| J21 patients | create/search/get/patch/reveal | T1–T8 ✅ (T3 added) | FH-08: PATCH forbidden field → 400 (was ZodError 500). FH-15: strict `PatientAddress` (no free-form record). Concurrency tests use two staff (login rotation) | — |
| J22 care team | assign/remove + step-up | T1–T6 ✅ (T2, T4, T5, T6 as separate tests) | — | — |
| J23 appointments | scoped list, transitions, reschedule | T1–T6 ✅ (T2 added) | AC-06: wrong role → 403 (audited), wrong state → 409 | — |
| J24 intakes | create/submit/review/amend, immutability | T1–T7 ✅ (T7 added) | — | — |
| J25 documents | categories, view/download, share, integrity | **T1–T8 added** | FH-04 list rule; W2-10/FH-10 integrity job audits + alerts mismatch *and* unreadable objects (and `sf_app` grant on `AlertEvent`); unshared doc → 404 for the patient | — |
| J26 notes + chart | append-only notes, chart | T1–T6 ✅ | — | — |
| J27 emergency + PO tools | request, queue, review, alerts | T1–T7 ✅ (T2, T4, T6 added) | FH-03 queue audits `PHI_LISTED` (fail closed). FH-09 `EMERGENCY_ACCESS_ENDED` written exactly once on the access path and by the alerts job, for reviewed grants too. FH-18: DB exclusion constraint, one active grant per user+patient (race → 409). Queue/review use `canHealth("emergency:review")` | review deadline (D-08, Asad) |
| J28 vendor gateway | BAA gate, minimisation, disclosures, AI summary | T1–T7 ✅ (T2–T7 added) | FH-06 gate runs before any decryption; 503 + BLOCKED; minimiser is null-safe | — |
| J29 retention + restore | dry-run/execute, legal hold, restore verify | T1–T5 ✅ (T2, T5 added) | FH-14: amendment chains + disclosure FKs fixed (`NO ACTION`/`SET NULL`, disclosure `patientId` nullable — the J29 migration had left it NOT NULL). S-17: audit/disclosure `patientId`/`intakeId` are plain UUIDs (no FK), so they keep naming the subject after deletion | — |
| J30 HC suite + CI | AC re-pointed, HC files, CI | T1–T3 ✅ (T2, T3 added) | FH-01 AC suite re-pointed to healthcare endpoints; FH-07 CI audit/env; e2e step always runs | container `next/font` download + Week 1 e2e (UI, Hassan) |

## R1–R27

| Rule | Status | Evidence |
|---|---|---|
| R1–R4, R6–R15 (Week 1) | Pass | AC-01..AC-16, AC-21, AC-22 re-pointed and green (`tests/security`) |
| R5 404/403 both audited | Pass (after FH-05) | `withApi` denial net; FH-05-T1..T3 |
| Retired endpoints absent | Pass (after FH-01) | FH-01-T1..T3 |
| R16 policy via `canHealth` | Pass | J19, FH-04 |
| R17 role DTOs | Pass (after FH-02) | J14-T18 |
| R18 PHI audit before return | Pass (after FH-03) | FH-03-T1/T2, J24-T7 |
| R19 audit/disclosure writers only | Pass | J20, J28-T4 |
| R20 field crypto AAD = id | Pass | seed + J24, J28 |
| R21 no PHI in URLs | Pass | search via POST body |
| R22 optimistic locking | Pass | J21-T5, J23-T5 |
| R23 vendor gateway only | Pass (after FH-06) | FH-06-T1, J28-T2..T7 |
| R24 MFA/step-up | Pass (after FH-13) | J18, J18-T8 |
| R25 document categories | Pass | J25-T1..T3 |
| R26 TLS/boot config | Pass (unit) | J17; Docker build env |
| R27 synthetic data | Pass | seed + MRN-TEST |

## Still open / decisions

- **Asad:** D-06..D-10 and D-12 decided 2026-11-27 (docs/healthcare/01 §3). D-11 (FH-12) decided for the emergency reason only (kept on the grant, D11-T1); intake/note amend, legal-hold and insurance-reveal reasons still open; the `effect` advisory exception (`GHSA-7589-6fvf-x4pw`) was approved by Asad on 2026-11-27, expiry 2026-12-31 (FH-23); ADR-011 accepted 2026-11-27 (D-06 admin rows); spec-check S-01..S-18 (incl. S-04: new policy actions so the remaining role checks in privacy/legal-hold/appointment services can move into `canHealth`).
- **Hassan:** healthcare UI (H16–H30), Week 1 case UI/e2e removal, self-hosted fonts so the container build does not download Google Fonts.
- **Process (F-22):** server work is on `BackendDevelop`; merging to `main` should go through a PR + review.
