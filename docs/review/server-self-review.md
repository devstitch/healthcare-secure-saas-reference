# Server self-review (J15) — R1–R15

Date: 2025-11-16 · Branch basis: `feat/srv-j15-attack-ci` (stacked on J14)

| Rule | Status | Notes |
|---|---|---|
| R1 | OK | Route Handlers under `src/app/api/**` use `withApi()`; public allowlist is register/login/health. |
| R2 | OK | Params/query/body parsed via `src/shared/schemas` with unknown keys rejected. |
| R3 | OK | Authorization via `src/server/policy` (`can`, `loadAuthorizedCase`, scoped lists). |
| R4 | OK | Owner/actor/role from session only; never from request body. |
| R5 | OK | Unreadable → 404; forbidden action → 403; both audit `ACCESS_DENIED` where required. |
| R6 | OK | State change + audit in one transaction; reveal/download fail closed if audit fails. |
| R7 | OK | Role DTOs in responses/queries; Prisma models not returned. |
| R8 | OK | Pino redact paths; security suite AC-13 canary check. |
| R9 | OK | Secrets via `src/server/config/env.ts`; `check:process-env` guard. |
| R10 | OK | Magic bytes, random keys, private bucket, ≤60s signed URLs. |
| R11 | OK | Endpoints match docs/10; attack tests in `tests/security`. |
| R12 | OK | No undocumented fields added in server workstream. |
| R13 | OK | `src/server/**` imports `server-only`. |
| R14 | OK | Pages/components do not import Prisma/repos (UI workstream owns pages). |
| R15 | OK | Mutations via Route Handlers; `runtime = "nodejs"` on DB/crypto routes. |

## Gaps / follow-ups

- AC-17 / AC-18 belong to the UI workstream (bundle check placeholder; Playwright XSS).
- AC-19 / AC-20 proven by CI wiring + evidence doc; throwaway branches must not merge.
- Postgres RLS on `"Case"` is defence-in-depth behind app policy (`RLS_ENABLED` / `withUserContext`).
