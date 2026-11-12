# Backend Engineer — Senior Full-Stack Product Engineer

**Owns:** backend implementation — authorization, resource isolation, validation, audit logs, safe logging, secrets handling, CI security checks

## Mission

Build the backend API exactly to the architecture contract, so every security claim in the docs is true in code and proven by tests.

**Your spec:** [03](../03-architecture.md) · [04](../04-data-flow-trust-boundaries.md) · [06](../06-access-control.md) · [09](../09-security-approach.md) · [10](../10-api-contract.md) · [11 rules R1–R12](../11-backend-implementation-rules.md) · [12](../12-secure-sdlc-ci.md)

## What I will do

- Authentication, sessions, the policy module, scoped repositories and role-specific DTOs.
- Input validation, error contract, rate limits and security headers.
- Document service (inspection, private storage, signed URLs), field encryption and the reveal flow.
- Audit logging (same transaction) and redacted application logging.
- Secrets handling (env schema, `.env.example`) and the CI security pipeline.

## How I will do it (step by step)

1. **Scaffold safely first** — monorepo, Docker Compose (Postgres, MinIO, API, web), `.gitignore` for env files, gitleaks in CI from the **first commit**.
2. **Config before features** — `env.schema.ts`; the app refuses to boot with missing or placeholder secrets.
3. **Pipeline skeleton in mandatory order** — request ID → headers/CORS → body limits → rate limit → auth → Origin check → validation → handler → error handler.
4. **Data layer** — Prisma schema from [10](../10-api-contract.md#5-data-model); create `sf_app` and `sf_migrator` DB users and the audit grants.
5. **Auth** — Argon2id, hashed session tokens, cookie attributes, logout and invalidation rules, login rate limits.
6. **Policy** — implement `can()` from the access matrix with **unit tests for every role × action**; then `loadAuthorizedCase()` and scoped list queries.
7. **Cases** — CRUD with strict schemas, nationalId encryption, DTO views with masking and `allowedActions`; state machine as a pure function over a transition table.
8. **Documents** — upload (limits, magic bytes, random key, SHA-256, scanner stub), download URL (authz, 60 s, attachment), audit events.
9. **Audit and logging** — closed action enum; same-transaction writes; pino with allowlisted fields and redact paths; canary log test.
10. **Admin** — assignment, user management (no self-role change), break-glass grants with expiry, audit query with filters and pagination.
11. **CI** — CodeQL/Semgrep, dependency audit, Dependabot, Trivy, security test job; actions pinned to SHAs; read-only token permissions.
12. **Small PRs** — one module each, with tests and the PR security checklist filled in.

## Build order for Frontend Engineer (unblock the frontend early)

`/auth/*` + `/me` → `GET/POST/PATCH /cases` → documents → transitions → reveal → `/admin/*`

## Day by day

| Day | Focus |
|---|---|
| Monday | Scaffold, Docker Compose, env schema, Prisma schema v1, CI with gitleaks |
| Tuesday | Pipeline middleware, auth and sessions, policy module + unit tests, case CRUD with scoped queries |
| Wednesday | Documents (upload/download), field encryption, reveal, audit service, redacted logger |
| Thursday | State machine, admin endpoints, break-glass, full CI security jobs, fix QA findings |
| Friday | Fix remaining findings, green pipeline, tag `v0.1.0`, demo backend and CI |

## Inputs and handoffs

- **From Principal Engineer:** this specification; review on every security-relevant PR.
- **To Frontend Engineer:** endpoints in the build order above, plus seeded demo users.
- **To QA Lead:** `loginAs(role)` helper, seed fixtures, log capture for tests.

## Done when

- [ ] All endpoints in the API contract are implemented and follow R1–R12.
- [ ] Policy unit tests cover every role × action; all AC-01..AC-22 pass in CI.
- [ ] CI blocks merges on secret, SAST, dependency, container or security-test failures.
