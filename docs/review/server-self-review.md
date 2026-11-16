# Server self-review (J15) — R1–R15

Date: 2026-11-16 · Branch basis: `feat/srv-j15-attack-ci` at round 2 (includes J14 round-2 fixes and J15 F-15..F-20)

| Rule | Status | Notes |
|---|---|---|
| R1 | OK | Route Handlers under `src/app/api/**` use `withApi()`; public allowlist is register/login/health. |
| R2 | OK | Params/query/body via `src/shared/schemas` (incl. `AuditQuery` / `NoteBody` after J14 fix). |
| R3 | OK | Authorization via `src/server/policy` (`can`, `loadAuthorizedCase`); admin/notes use `can()` + `ACCESS_DENIED` (J14 F-01/F-03). |
| R4 | OK | Owner/actor/role from session only; never from request body. |
| R5 | OK | Unreadable → 404; forbidden → 403; denials audited as `ACCESS_DENIED`. |
| R6 | OK | State change + audit in one transaction; reveal/download fail closed if audit fails. |
| R7 | OK | Role DTOs in responses/queries; Prisma models not returned. |
| R8 | OK | Pino redact paths; security suite AC-13 canary check via API bodies. |
| R9 | OK | Secrets via `src/server/config/env.ts`; `check:process-env` guard; `RLS_ENABLED` in schema. |
| R10 | OK | Magic bytes, random keys, private bucket, ≤60s signed URLs; AC-10 hits MinIO after expiry. |
| R11 | OK | Endpoints match docs/10; attack tests in `tests/security` (AC-17/18 UI). |
| R12 | OK | No undocumented fields added in server workstream. |
| R13 | OK | `src/server/**` imports `server-only`. |
| R14 | OK | Pages/components do not import Prisma/repos (UI workstream owns pages). |
| R15 | OK | Mutations via Route Handlers; `runtime = "nodejs"` on DB/crypto routes. |

## Gaps / follow-ups

- AC-17 / AC-18 belong to the UI workstream.
- AC-19 / AC-20 red runs are recorded in `docs/qa/ci-evidence.md` (round 2: PRs #5 and #6).
- Case RLS remains opt-in; `ADR-005` is **Proposed** (awaiting architecture review). App policy is the source of truth.
- docs/06 `case:note` row is held back until approved (J14 F-17); code already enforces it.
- Remaining audit exceptions (zod, Prisma CLI deps) are GHSA-allowlisted until 2026-12-31; upgrades to Zod 4 / Prisma 7 are Week 2 work.
