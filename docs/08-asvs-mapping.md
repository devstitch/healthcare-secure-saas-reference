# 08 — OWASP ASVS Mapping (Level 1 starter)

Map each area to the **current ASVS release** by requirement ID (add the IDs in the first column as you go). This table starts from areas, so it stays valid regardless of chapter renumbering between ASVS versions.

| ASVS area | Requirement IDs | SecureFlow control | Evidence |
|---|---|---|---|
| Architecture, design & threat modelling | | Trust boundaries, data flows, threat model | docs/03, 04, 05 · ADR-001..004 (ADR-005 proposed) · `src/server/http/with-api.ts` (pipeline) |
| Authentication | | Argon2id, rate limits, generic errors, no enumeration | `src/server/auth/password.ts` · `src/app/api/auth/login/route.ts` (dummy hash, generic error) · `src/server/http/rate-limit.ts` · `tests/security/session.test.ts` "AC-16 20+ failed logins from one IP → 429 with generic message" |
| Session management | | HttpOnly/Secure/SameSite cookie, idle + absolute timeout, invalidation on logout/role change | `src/server/auth/session.ts` (32-byte token, SHA-256 at rest, cookie flags, rotation) · `session.test.ts` "AC-15 session cookie after logout or expiry → 401", "AC-21 deactivated user keeps using existing session → 401" · `tests/integration/j14-workflow.test.ts` J14-T9 |
| Authorization / access control | | Central policy, scoped queries, 404 on deny, no mass assignment, deny by default | `src/server/policy/{can,authorize,transitions}.ts` · `tests/unit/j9-policy.test.ts` (15 actions × 6 actors, J9-T8 100 % branches) · `tests/security/{idor.cases,idor.documents,mass-assignment,status-abuse,privilege-escalation}.test.ts` AC-01..AC-09 |
| Validation, sanitisation & encoding | | Strict Zod schemas, output DTOs, CSP | `src/shared/schemas/*` (`.strict()`) · `src/server/dto/case-views.ts` · `src/middleware.ts` (headers) · AC-05, AC-14 (`error-leakage.test.ts`) · AC-18 *not yet implemented (UI)* |
| Data protection & cryptography | | Classification, AES-256-GCM field encryption, masking, reveal audit | docs/01 (*37 fields missing, midweek M-06*) · `src/server/crypto/field-crypto.ts` (AAD = caseId) · `src/server/services/reveal.service.ts` (fail closed) · `tests/security/reveal.test.ts` AC-22 |
| Files & resources | | Size/type/magic-byte checks, private bucket, signed URLs, random keys | `src/server/storage/{file-inspector,s3}.ts` · `src/server/services/documents.service.ts` · `tests/security/{files,upload-abuse}.test.ts` AC-10, AC-11, AC-12 |
| Error handling, logging & audit | | Error contract, redaction, append-only audit | `src/server/http/errors.ts` · `src/server/logging/logger.ts` (`REDACT_PATHS`, Prisma error wrapping) · `src/server/audit/audit.ts` · `prisma/migrations/20251113000001_db_grants` (REVOKE UPDATE/DELETE) · AC-09, AC-13 (`log-leakage.test.ts`), AC-14 |
| Configuration & secrets | | Validated env, no secrets in repo or bundle, CI scanning | `src/server/config/env.ts` · `scripts/check-process-env.mjs` (J3-T9) · `.gitleaks.toml` · AC-19 red run `43848288013` · AC-17 *`check:bundle` is a placeholder (UI)* |
| Secure build & dependencies | | SAST, dependency & container scanning, pinned actions | `.github/workflows/{ci,codeql}.yml` · `scripts/{check-audit,check-sarif,check-workflow-pins}.mjs` · `tests/unit/j15-ci.test.ts` J15-T2..T12 · AC-20 red run `43848296522` |

## OWASP principles we applied

| Principle | How |
|---|---|
| Least privilege | Role matrix, `sf_app` DB user, scoped storage keys, read-only CI token |
| Deny by default | Policy `default: false`; authenticated-by-default routes |
| Defence in depth | Policy + scoped queries + (optional) RLS; UUIDs + authz |
| Fail securely | Reveal fails closed if audit fails; generic errors |
| Complete mediation | Authorization on every request, from DB-loaded resources |
| Separation of duties | Team reviews, Admin assigns/closes, nobody edits audit |
| Keep security simple | One policy function, one pipeline order |
