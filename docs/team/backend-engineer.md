# Backend Engineer — Senior Full-Stack Product Engineer

**Owns:** backend implementation — authorization, resource isolation, validation, audit logs, safe logging, secrets handling, CI security checks

## Mission

Build the backend API exactly to the architecture contract, so every security claim in the docs is true in code and proven by tests.

**Your area (per [ADR-005](../adr/ADR-005-nextjs-fullstack-supabase.md)):** `apps/web/src/app/api/**` (route handlers), `apps/web/src/server/**`, `apps/web/src/proxy.ts`, `supabase/**`, `packages/policy`, `packages/schemas`, `tests/security`, CI.

**Your spec:** [03](../03-architecture.md) · [04](../04-data-flow-trust-boundaries.md) · [06](../06-access-control.md) · [09](../09-security-approach.md) · [10](../10-api-contract.md) · [11 rules R1–R13](../11-backend-implementation-rules.md) · [12](../12-secure-sdlc-ci.md)

## What I will do

- Authentication, sessions, the policy module, scoped repositories and role-specific DTOs.
- Input validation, error contract, rate limits and security headers.
- Document service (inspection, private storage, signed URLs), field encryption and the reveal flow.
- Audit logging (same transaction) and redacted application logging.
- Secrets handling (env schema, `.env.example`) and the CI security pipeline.

## How I will do it (step by step)

1. **Scaffold safely first** — npm workspaces monorepo, `apps/web` (Next.js App Router), `supabase init` (`config.toml`, `migrations/`), `.gitignore` for env files, gitleaks in CI from the **first commit**.
2. **Config before features** — `src/server/config/env.ts`; the app refuses to boot with missing or placeholder secrets (incl. Supabase local demo keys outside local dev).
3. **Pipeline skeleton in mandatory order** — `proxy.ts` (request ID → security headers → cookie refresh, no authz) then `defineRoute()` (body limits → rate limit → auth → Origin check → validation → handler → error handler); route-inventory test.
4. **Data layer** — SQL migrations from [10](../10-api-contract.md#5-data-model): tables, RLS on every table, column grants, revoked default grants, `service_role`-only write RPCs, append-only audit triggers ([06 §8](../06-access-control.md#8-database-privileges-and-row-level-security-supabase)); generate types.
5. **Auth** — Supabase Auth via `@supabase/ssr` server clients only, HttpOnly cookie options, `getUser()` + `profiles` per request, sign-up disabled + admin-created registration, logout and session revocation, `config.toml` session and rate limits, app login rate limits.
6. **Policy** — implement `can()` from the access matrix with **unit tests for every role × action**; then `loadAuthorizedCase()` and scoped list queries.
7. **Cases** — CRUD with strict schemas, nationalId encryption, DTO views with masking and `allowedActions`; state machine as a pure function over a transition table.
8. **Documents** — upload (limits, magic bytes, random key, SHA-256, scanner stub) to the private Supabase Storage bucket, download URL (authz, 60 s, `download`), audit events.
9. **Audit and logging** — closed action enum; writes inside the same RPC; pino with allowlisted fields and redact paths; Supabase errors wrapped; canary log test.
10. **Admin** — assignment, user management (no self-role change), break-glass grants with expiry, audit query with filters and pagination.
11. **CI** — Supabase CLI stack in CI, `supabase db lint`, boundary check, CodeQL/Semgrep, dependency audit, Dependabot, Trivy, security test job (incl. AC-23 direct-Supabase attacks); actions pinned to SHAs; read-only token permissions.
12. **Small PRs** — one module each, with tests and the PR security checklist filled in.

## Build order for Frontend Engineer (unblock the frontend early)

`/api/auth/*` + `/api/me` → `GET/POST/PATCH /api/cases` → documents → transitions → reveal → `/api/admin/*`

## Day by day

| Day | Focus |
|---|---|
| Monday | Scaffold, Supabase CLI stack, env schema, SQL migrations v1 (tables, RLS, grants), CI with gitleaks |
| Tuesday | `proxy.ts` + `defineRoute()` pipeline, Supabase Auth and sessions, policy module + unit tests, case CRUD with scoped queries |
| Wednesday | Documents (upload/download), field encryption, reveal, audit service, redacted logger |
| Thursday | State machine, admin endpoints, break-glass, full CI security jobs, fix QA findings |
| Friday | Fix remaining findings, green pipeline, tag `v0.1.0`, demo backend and CI |

## Inputs and handoffs

- **From Principal Engineer:** this specification; review on every security-relevant PR.
- **To Frontend Engineer:** endpoints in the build order above, plus seeded demo users.
- **To QA Lead:** `loginAs(role)` helper, seed fixtures, log capture for tests.

## Done when

- [ ] All endpoints in the API contract are implemented and follow R1–R13.
- [ ] Policy unit tests cover every role × action; all AC-01..AC-24 pass in CI.
- [ ] CI blocks merges on secret, SAST, dependency, container or security-test failures.
