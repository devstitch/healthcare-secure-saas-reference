# 08 — OWASP ASVS Mapping (Level 1 starter)

Map each area to the **current ASVS release** by requirement ID (add the IDs in the second column as you go). Rows start from areas so they stay valid across ASVS chapter renumbering.

**Evidence rules:** every row names the implementing file(s) and the test(s) that fail if the control is removed. Test names start with their acceptance-criterion ID (`AC-xx` for Week 1, `HC-xx` for healthcare) so `npm run test:security -- -t "AC-01"` runs one control. The final audits (A4 / B4) confirm each listed file and test exists and passes, and replace any path that differs in the repo.

| ASVS area | Requirement IDs | SecureFlow control | Implementation | Tests (evidence) |
|---|---|---|---|---|
| Architecture, design & threat modelling | | Trust boundaries, data flows, threat model, ePHI map | `docs/03`, `docs/04`, `docs/05`, `docs/healthcare/03`, `docs/healthcare/11` | Review reports `docs/review/*-review.md`, `docs/review/week2-safeguards-audit.md` |
| Authentication | | Argon2id, rate limits, generic errors, no enumeration, workforce MFA, step-up | `src/server/auth/password.ts`, `src/server/auth/mfa.ts`, `src/server/auth/step-up.ts`, `src/server/http/rate-limit.ts` | `tests/security/session.test.ts` › "AC-16 …"; `tests/security/healthcare/mfa-stepup.test.ts` › "HC-10 …", "HC-11 …" |
| Session management | | HttpOnly/Secure/SameSite cookie, hashed tokens, idle + absolute timeout per role, invalidation on logout/role change/deactivation | `src/server/auth/session.ts`, `src/server/auth/get-session-user.ts`, `src/server/http/with-api.ts` | `tests/security/session.test.ts` › "AC-15 …", "AC-21 …"; `tests/security/healthcare/mfa-stepup.test.ts` › "HC-24 …"; `tests/e2e/session.spec.ts` |
| Authorization / access control | | Central policy, scoped queries, 404 on deny, no mass assignment, deny by default, care-team ABAC, minimum-necessary DTOs, emergency access | `src/server/policy/can.ts`, `src/server/policy/healthcare.ts`, `src/server/policy/authorize.ts`, `src/server/dto/` | `tests/security/idor.cases.test.ts`, `idor.documents.test.ts`, `mass-assignment.test.ts`, `privilege-escalation.test.ts` › "AC-01 …" – "AC-09 …"; `tests/security/healthcare/cross-patient.test.ts`, `roles-minimum-necessary.test.ts`, `emergency.test.ts` › "HC-01 …" – "HC-09 …"; `tests/unit/policy/*.test.ts` |
| Validation, sanitisation & encoding | | Strict Zod schemas, output DTOs, CSP, text-only rendering of user and AI content | `src/shared/schemas/`, `src/server/http/with-api.ts`, `src/middleware.ts` | `tests/security/mass-assignment.test.ts` › "AC-05 …"; `error-leakage.test.ts` › "AC-14 …"; `tests/e2e/xss.spec.ts` › "AC-18 …"; `tests/security/healthcare/vendor.test.ts` › "HC-19 …" |
| Data protection & cryptography | | Classification, AES-256-GCM field encryption with keyring and AAD, masking, reveal audit, TLS enforcement | `src/server/crypto/field-crypto.ts`, `src/server/config/env.ts`, `src/server/dto/` | `tests/security/reveal.test.ts` › "AC-22 …"; `tests/security/healthcare/transport-config.test.ts` › "HC-20 …", "HC-21 …"; `tests/unit/crypto/field-crypto.test.ts` |
| Files & resources | | Size/type/magic-byte checks, EXIF strip, private bucket, signed URLs ≤ 60 s, random keys, category rules, integrity job | `src/server/storage/file-inspector.ts`, `src/server/storage/s3.ts`, `scripts/document-integrity.ts` | `tests/security/files.test.ts` › "AC-10 …"; `upload-abuse.test.ts` › "AC-11 …", "AC-12 …"; `tests/security/healthcare/documents.test.ts` › "HC-27 …", "HC-28 …" |
| Error handling, logging & audit | | Error contract, redaction, append-only hash-chained audit, PHI read audit (fail closed) | `src/server/http/errors.ts`, `src/server/logging/logger.ts`, `src/server/audit/audit.ts`, `scripts/audit-verify.ts` | `tests/security/log-leakage.test.ts` › "AC-13 …"; `error-leakage.test.ts` › "AC-14 …"; `tests/security/healthcare/audit.test.ts` › "HC-12 …", "HC-13 …"; leakage sweep › "HC-14 …" |
| Configuration & secrets | | Validated server-only env, no secrets in repo or bundle, CI scanning | `src/server/config/env.ts`, `scripts/check-bundle.mjs`, `.github/workflows/ci.yml` | `tests/unit/config/env.test.ts`; `npm run check:bundle` › "AC-17"; `docs/qa/ci-evidence.md` › "AC-19", "AC-20" |
| Secure build & dependencies | | SAST, dependency & container scanning, pinned actions, outbound-call static check | `.github/workflows/ci.yml`, `.github/workflows/codeql.yml`, `.github/dependabot.yml` | CI run links in `docs/qa/ci-evidence.md`; `tests/security/healthcare/vendor.test.ts` › "HC-30 …" |

## OWASP principles we applied

| Principle | How |
|---|---|
| Least privilege | Role matrix, care-team ABAC, `sf_app` DB user, scoped storage keys, read-only CI token |
| Deny by default | Policy `default: false`; authenticated-by-default routes |
| Defence in depth | Policy + scoped queries + DTO key-set tests; UUIDs + authz |
| Fail securely | PHI reads and reveals fail closed if audit fails; generic errors |
| Complete mediation | Authorization on every request, from DB-loaded resources |
| Separation of duties | Clinicians treat, admins administer, privacy officer reviews, nobody edits audit |
| Keep security simple | One policy module, one pipeline, one vendor gateway |
