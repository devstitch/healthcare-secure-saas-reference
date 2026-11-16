# Traceability Matrix

> **Partial.** This file was created during the J14/J15 phase reviews (A2). The full matrix covering every docs/10 endpoint, AC-01..AC-22 and all J/H phases is produced by the kickoff review (A1), which has not been run yet. Rows below cover only what J14 and J15 build or test.
>
> Status values: **Planned** → **Implemented** (code on branch) → **Tested** (named test exists and asserts the behaviour; run evidence attached) → **Accepted** (phase APPROVED). "Findings" lists open finding IDs from `docs/review/<phase>-review.md`; empty means clean.
>
> Last updated: mid-week audit + Week-1 sign-off on `main` `bfd4bca` (2026-11-16). "CI ✅" = passed in main CI run `43856669111` (opened with `gh`); integration/security suites were not run on the review machine (no Docker).

| Requirement | Spec ref | Built in phase | Test IDs | Status | Findings |
|---|---|---|---|---|---|
| `POST /api/cases/:id/transitions`: state machine, 403 wrong role / 409 wrong state, reasons | docs/10 §1, §4 · docs/06 §4 | J14 | J14-T1..T5, J14 INFO_REQUESTED test, AC-06 | Tested (CI ✅ `bfd4bca`) | J14 F-02 (no race test), F-13 |
| `CASE_STATUS_CHANGED` + `StatusChange` in one transaction, status-guarded | docs/09 §6 · R6 | J14 | J14-T2 | Tested (CI ✅ `bfd4bca`) | J14 F-02 |
| `POST /api/cases/:id/notes`: Team (assigned) / Admin via `case:note` | docs/10 §1 · docs/06 §3 (edit pending approval) | J14 | J14 notes test | Tested (CI ✅ `bfd4bca`) | J14 F-12, F-17 |
| `POST /api/admin/cases/:id/assign`: active TEAM only, `CASE_ASSIGNED` | docs/10 §1, §2 · docs/06 §4 `case:assign` | J14 | J14-T6, J14-T7, AC-07 | Tested (CI ✅ `bfd4bca`) | — |
| `GET /api/admin/users`: no secrets | docs/10 §1 · docs/06 §4 `user:manage` | J14 | J14-T10 | Tested (CI ✅ `bfd4bca`) | J14 F-10 (no pagination) |
| `PATCH /api/admin/users/:id`: target ≠ self, audit, invalidate sessions | docs/10 §1 · docs/09 §2 · docs/06 §6 | J14 | J14-T8, J14-T9, AC-09, AC-21 | Tested (CI ✅ `bfd4bca`) | J14 F-15 |
| `GET /api/admin/audit`: strict filters, capped, read-only | docs/10 §1 · docs/09 §6 · docs/06 §4 `audit:read` | J14 | J14-T11, J14-T12, J14 non-admin audit test, AC-09 | Tested (CI ✅ `bfd4bca`) | — |
| Every denial audited as `ACCESS_DENIED` | docs/06 §6 · R5 · docs/03 §5 step 8 | J5/J9 (pipeline), J14 (admin + notes) | AC-01, AC-06, AC-07, J14-T6, J14-T8, notes test | Tested (CI ✅ `bfd4bca`) | J14 F-20 (no per-route guard test) |
| Retention: closed case DB rows + bucket objects after 90 days, fail closed | docs/01 Retention | J14 | J14-T13 | Implemented | J14 F-05 (no failure test), F-08 (object delete not asserted) |
| Case RLS + `withUserContext()` (stretch) | docs/06 §8 · ADR-005 (proposed) | J14 | J14-T14 | Implemented (opt-in, unused) | J14 F-04, F-17, F-18 |
| AC-01 IDOR case (API half) | docs/07 | J11 (control), J15 (test) | AC-01 | Tested (CI ✅ `bfd4bca`) | — (page half: H-phase) |
| AC-02 list isolation | docs/07 | J11, J15 | AC-02 | Tested (CI ✅ `bfd4bca`) | J15 F-11 |
| AC-03 IDOR document | docs/07 | J12, J15 | AC-03 | Tested (CI ✅ `bfd4bca`) | — |
| AC-04 T2 vs T1 case | docs/07 | J11, J15 | AC-04 | Tested (CI ✅ `bfd4bca`) | J15 F-11 |
| AC-05 mass assignment | docs/07 | J10/J11, J15 | AC-05 | Tested (CI ✅ `bfd4bca`) | — |
| AC-06 status abuse | docs/07 | J14, J15 | AC-06, J14-T1 | Tested (CI ✅ `bfd4bca`) | — |
| AC-07 team self-assign | docs/07 | J14, J15 | AC-07, J14-T6 | Tested (CI ✅ `bfd4bca`) | — |
| AC-08 admin download without break-glass | docs/07 | J12/J13, J15 | AC-08 | Tested (CI ✅ `bfd4bca`) | — |
| AC-09 admin self-role / audit immutable | docs/07 | J4 (grants), J14, J15 | AC-09, J14-T8, J14-T11 | Tested (CI ✅ `bfd4bca`) | — |
| AC-10 signed URL expiry denied by storage | docs/07 | J12, J15 | AC-10 | Tested (CI ✅ `bfd4bca`) | — |
| AC-11 upload abuse | docs/07 | J12, J15 | AC-11 | Tested (CI ✅ `bfd4bca`) | — |
| AC-12 path traversal | docs/07 | J12, J15 | AC-12 | Tested (CI ✅ `bfd4bca`) | — |
| AC-13 no PII/secrets in logs | docs/07 · docs/09 §7 | J6, J15 | AC-13 | Tested (CI ✅ `bfd4bca`) | — |
| AC-14 error contract, no leakage | docs/07 · docs/09 §1 | J5, J15 | AC-14 | Tested (CI ✅ `bfd4bca`) | — |
| AC-15 session after logout / expiry | docs/07 | J8, J15 | AC-15 | Tested (CI ✅ `bfd4bca`) | — |
| AC-16 login rate limit | docs/07 | J7, J15 | AC-16 | Tested (CI ✅ `bfd4bca`) | — |
| AC-17 bundle / RSC leak | docs/07 | H-phase (bundle check) | — | Planned (`check:bundle` placeholder passes) | M-07 (Hassan) |
| AC-18 stored XSS | docs/07 | H-phase (Playwright) | — | Planned | M-01 (Hassan) |
| AC-19 secret in PR fails CI | docs/07 · docs/12 §1 | J15 | J15-T4, J15-T8, red run `43848288013` | Tested (CI evidence ✅) | — |
| AC-20 vulnerable dependency fails CI | docs/07 · docs/12 §1 | J15 | J15-T5, J15-T9, red run `43848296522` | Tested (CI evidence ✅) | audit exceptions pending approval |
| AC-21 deactivated user session | docs/07 | J8, J14, J15 | AC-21 | Tested (CI ✅ `bfd4bca`) | — |
| AC-22 reveal requires reason + audited | docs/07 | J13, J15 | AC-22 | Tested (CI ✅ `bfd4bca`) | — |
| CI: gitleaks, CodeQL, npm audit, Trivy, Dependabot | docs/12 §1 | J15 | J15-T1..T12 | Tested (CI ✅) | J15 F-08, F-09 |
| Actions pinned to full SHA (enforced) | docs/12 | J15 | J15-T2, J15-T2b | Tested (run: pass + fixture fails) | J15 F-16 (gitleaks binary unverified) |
| Workflow default permissions read-only | docs/12 | J15 | J15-T3 | Tested (run) | — |
| Container runs as non-root | docs/12 · J2 | J2, J15 (CI) | J2-T4 | Tested (CI ✅ container job) | — |
| e2e in CI on every PR | docs/12 · DoD | J15 (wiring), H-phases (specs) | — | Implemented (skips without specs) | J15 F-13 |
| CODEOWNERS + branch protection | docs/12 | J1 (file), Asad (settings) | — | Planned | J15 F-14 |

## Mid-week audit additions (`docs/review/midweek-audit.md`)

| Requirement | Spec ref | Built in phase | Test IDs | Status | Findings |
|---|---|---|---|---|---|
| All docs/10 routes implemented, none extra | docs/10 §1 | J5–J14 | route inventory | Implemented (20/20) | — |
| `POST /api/cases` authorised via `can("case:create")` + audited denial | docs/06 §2 · R3/R5 | J11 | — | Implemented (hand-rolled role check) | M-04 |
| `POST /api/admin/break-glass` via `can("breakglass:start")`, one grant per case | docs/04 DF-6 · docs/06 | J13 | — | Implemented (role-array gate, per-admin grant) | M-03 |
| Auth flows through a service layer | docs/03 layer rules | J8 | AC-15, AC-16 | Implemented (logic in route handlers) | M-05 |
| Every data-model field classified | docs/01 · CLAUDE.md rule 2 | J4+ | — | Partial (37 fields missing) | M-06 |
| Every denial audited (download non-CLEAN, reveal customer branch) | R5 · docs/06 §6 | J12, J13 | — | Partial | M-08 |
| Strict query schema on every GET | R2 | J5, J8, J14 | — | Partial (`/me`, `/admin/users`, `/health`) | M-10 |
| Pages read via `src/server/queries` | docs/03 · rule 8 | H-phases | — | Planned (no pages yet) | M-01 |
| Fresh clone with README only | DoD | J4 / J15 | — | Not met | M-18 |
| Public-release hygiene (author emails, example keys) | DoD | Release | — | Not met | M-09, M-17 |
| J1–J13 approved reviews | CLAUDE.md workflow | J1–J13 | — | Missing | M-02 |
