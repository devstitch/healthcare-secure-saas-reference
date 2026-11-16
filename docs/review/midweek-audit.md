# Mid-week Audit: SecureFlow (whole repo, backend focus)

| | |
|---|---|
| Scope | `main` at `bfd4bca` (J1–J15 merged via PR #1/#2; review docs via PR #23). Code identical to J15 `afc6feb` |
| Reviewer | Asad (via Claude Code, A3) |
| Date | 2026-11-16 |
| Method | Read code + docs 03/04/06/09/10; local lint/typecheck/unit/build on `afc6feb`; main CI run `43856669111` logs (opened with `gh`) |
| Not verified locally | Integration + security suites (no Docker on the review machine). CI evidence is used instead and cited |

## Summary

The backend is in good shape:

- **Routes:** all 20 `docs/10` routes are implemented, with no extra routes.
- **Pipeline:** every route goes through `withApi()` (Zod, rate limit, Origin check, `Cache-Control: no-store`).
- **Errors and logs:** Prisma errors are wrapped before logging, and the pino redact paths match docs/09 §7 exactly.
- **Database:** `sf_app` cannot UPDATE/DELETE audit rows.
- **CI on `main` is green:** 877 unit+integration tests, 18 security tests, gitleaks, npm audit gate, Trivy (OS + library), CodeQL SARIF gate, and J2-T4.

The main gaps:

- **No UI at all yet.** There are no pages, no e2e specs, and `check:bundle` is a placeholder. That blocks the Friday demo and AC-17/AC-18.
- **J1–J13 have no approved review.** They reached `main` inside PR #1.
- **Policy gaps in three services.** Break-glass, case creation and the customer reveal path check roles by hand instead of calling `can()`, so some denials are not audited.
- **Auth routes bypass the service layer.** Login, register and logout talk to Prisma directly.

**Counts:** 🔴 0 · 🟠 2 · 🟡 8 · 🔵 8 (M-01..M-18), plus carried-over items in §10.

## 1. Route inventory (docs/10 §1 vs `src/app/api/**/route.ts`)

| docs/10 route | File | Built | Phase |
|---|---|---|---|
| `POST /api/auth/register` | `src/app/api/auth/register/route.ts` | ✅ | J8 |
| `POST /api/auth/login` | `src/app/api/auth/login/route.ts` | ✅ | J8 |
| `POST /api/auth/logout` | `src/app/api/auth/logout/route.ts` | ✅ | J8 |
| `GET /api/me` | `src/app/api/me/route.ts` | ✅ | J8 |
| `GET/POST /api/cases` | `src/app/api/cases/route.ts` | ✅ | J11 |
| `GET/PATCH /api/cases/:id` | `src/app/api/cases/[id]/route.ts` | ✅ | J11 |
| `POST /api/cases/:id/transitions` | `src/app/api/cases/[id]/transitions/route.ts` | ✅ | J14 |
| `POST /api/cases/:id/reveal` | `src/app/api/cases/[id]/reveal/route.ts` | ✅ | J13 |
| `POST /api/cases/:id/notes` | `src/app/api/cases/[id]/notes/route.ts` | ✅ | J14 |
| `GET/POST /api/cases/:id/documents` | `src/app/api/cases/[id]/documents/route.ts` | ✅ | J12 |
| `GET /api/documents/:id/download-url` | `src/app/api/documents/[id]/download-url/route.ts` | ✅ | J12 |
| `POST /api/admin/cases/:id/assign` | `src/app/api/admin/cases/[id]/assign/route.ts` | ✅ | J14 |
| `POST /api/admin/break-glass` | `src/app/api/admin/break-glass/route.ts` | ✅ | J13 |
| `GET /api/admin/users` | `src/app/api/admin/users/route.ts` | ✅ | J14 |
| `PATCH /api/admin/users/:id` | `src/app/api/admin/users/[id]/route.ts` | ✅ | J14 |
| `GET /api/admin/audit` | `src/app/api/admin/audit/route.ts` | ✅ | J14 |
| `GET /api/health` | `src/app/api/health/route.ts` | ✅ | J5 |

**Routes not in the contract:** none. **Contract routes not built:** none.
**Pages:** only `src/app/layout.tsx` and `src/app/page.tsx`. None of the `(public|customer|team|admin)` route groups from the week-1 plan exist (H-phases, M-01).

## 2. Per-route controls

All routes use `withApi()`. Every route gets a request id, body limit, Origin check on POST/PATCH/PUT/DELETE, and `Cache-Control: no-store` on every JSON response (`src/server/http/with-api.ts:178-183,236-241,255`). Role views come from `src/server/dto/case-views.ts`.

| Route | Auth | Schema | Policy action | Audit | DTO | Rate limit | Gap |
|---|---|---|---|---|---|---|---|
| register | public | `Register` | — | `USER_REGISTERED` | `{ok}` | `register` | logic in route (M-05) |
| login | public | `Login` | — | `AUTH_LOGIN_*` | `{ok}` | `login` | logic in route (M-05) |
| logout | ✅ | — | — | `AUTH_LOGOUT` | `{ok}` | default | logic in route (M-05) |
| me | ✅ | no query schema | — | — | `{id,email,role}` | default | M-10 |
| GET cases | ✅ | `ListQuery` | `listWhereFor` | — | role view | default | — |
| POST cases | ✅ | `CreateCase` | ❌ hand-rolled `role !== "CUSTOMER"` | `CASE_CREATED` | role view | default | M-04 |
| GET/PATCH case | ✅ | `IdParam`/`UpdateCase` | `case:read` / `case:update` | `CASE_UPDATED` | role view | default | — |
| transitions | ✅ | `Transition` | `case:read` + `canTransition` | `CASE_STATUS_CHANGED` | role view | default | — |
| reveal | ✅ | `Reveal` | `case:reveal` (customer branch hand-rolled) | `FIELD_REVEALED` (fail closed) | `{field,value}` | `reveal` | M-08 |
| notes | ✅ | `NoteBody` | `case:note` | — (docs/10: none) | note | default | spec drift J14 F-17 |
| GET/POST documents | ✅ | `IdParam`, multipart 10 MB | `case:read` / `document:upload` | `DOCUMENT_UPLOADED`/`_REJECTED` | metadata | default | M-11 |
| download-url | ✅ | `IdParam` | `document:download` | `DOCUMENT_DOWNLOAD_URL_ISSUED` (fail closed) | `{url,expiresInSeconds}` | `downloadUrl` | M-08 |
| assign | ✅ | `Assign` | `case:assign` | `CASE_ASSIGNED` | `{id,assignedToId}` | default | — |
| break-glass | `["ADMIN"]` role gate | `BreakGlass` | ❌ no `can("breakglass:start")` | `BREAK_GLASS_STARTED` | `{id,expiresAt}` | default | M-03 |
| admin users GET | ✅ | no query schema | `user:manage` | — | user DTO (no hash) | default | M-10 |
| admin users PATCH | ✅ | `UpdateUser` | `user:manage` + self check | `USER_ROLE_CHANGED`/`_DEACTIVATED` | user DTO | default | — |
| admin audit | ✅ | `AuditQuery` | `audit:read` | — | audit DTO | default | — |
| health | public | — | — | — | `{ok}` | none | M-10 |

## 3. Policy coverage (docs/06 §2 × §3)

`src/server/policy/types.ts` ACTIONS has 15 actions (docs/06 §2 has 14; `case:note` pending approval). `tests/unit/j9-policy.test.ts` checks **every action × 6 actors**: customer owner, customer other, team assignee, team other, admin, admin with break-glass. That's 738 generated cases, and J9-T8 asserts 100 % branch coverage on `src/server/policy`, which passes in CI.

**Gap:** `can()` defines `case:create` and `breakglass:start` (`src/server/policy/can.ts:20-27`), but **no service calls them**. Those decisions are made by hand-rolled role checks instead (M-03, M-04). So the matrix test proves the policy is right, but it doesn't prove the service actually asks it.

## 4. Data flows DF-1..DF-6 (docs/04) → code

| DF | Step / control | Where | Status |
|---|---|---|---|
| DF-1 | Rate limit, Origin, Zod | `src/app/api/auth/login/route.ts:21-27` → `with-api.ts:143-222` | ✅ |
| DF-1 | Generic error + dummy hash timing | `login/route.ts:33-35,52` | ✅ |
| DF-1 | Rotate session, 32 random bytes, SHA-256 stored | `login/route.ts:56-61`, `src/server/auth/session.ts:11,15` | ✅ |
| DF-1 | Cookie HttpOnly; SameSite=Lax; Secure via `COOKIE_SECURE` | `session.ts:137-145` | ✅ |
| DF-1 | No raw email in failure audit | `login/route.ts:39-50` | ✅ |
| DF-1 | Layering (route → service) | Prisma used directly in route | ❌ M-05 |
| DF-2 | `ownerId` from session; strict schema | `cases.service.ts:59` (`ownerId: user.id`), `CreateCase` | ✅ |
| DF-2 | AES-256-GCM, AAD = caseId | `cases.service.ts:51` `encrypt(nationalId, caseId)` | ✅ |
| DF-2 | Insert + `CASE_CREATED` in one tx, no values in audit | `cases.service.ts:54-77` | ✅ |
| DF-2 | Authorisation via policy | hand-rolled role check `cases.service.ts:48` | ⚠️ M-04 |
| DF-2 | Submit: ≥1 document, state machine, audit | `transitions.service.ts:22,69-72,74-100` | ✅ |
| DF-3 | Owner + editable status | `documents.service.ts:27` (`document:upload`) | ✅ |
| DF-3 | Magic bytes, sanitised name, SHA-256 | `src/server/storage/file-inspector.ts:8-61` | ✅ |
| DF-3 | Random key `cases/{caseId}/{uuid}` | `documents.service.ts:60-61` | ✅ |
| DF-3 | 5-file limit | `documents.service.ts:28-31` (outside tx) | ⚠️ M-11 |
| DF-3 | Audit reason code only | `documents.service.ts:43-55` | ✅ |
| DF-4 | Load doc → case → `can(document:download)` | `documents.service.ts:119-122` | ✅ |
| DF-4 | Block until CLEAN | `documents.service.ts:123-125` (403, not audited) | ⚠️ M-08 |
| DF-4 | ≤60 s, attachment, URL never logged | `documents.service.ts:128`, `src/server/storage/s3.ts:53-55`, redact `url` | ✅ |
| DF-4 | Audit fail-closed | `documents.service.ts:130-146` | ✅ |
| DF-5 | Reveal rate limit, reason schema | `reveal/route.ts` (`rateLimit: "reveal"`, `Reveal`) | ✅ |
| DF-5 | Assignee / admin + break-glass via policy | `reveal.service.ts:48-49` | ✅ |
| DF-5 | Customer last-4 only | `reveal.service.ts:25-45` (hand-rolled branch) | ⚠️ M-08 |
| DF-5 | Fail closed on audit failure; no-store | `reveal.service.ts:60-77`; `with-api.ts:239-241` | ✅ |
| DF-6 | Admin only via policy | role array `break-glass/route.ts:11`, no `can()` | ❌ M-03 |
| DF-6 | One active grant **per case** | `break-glass.service.ts:22-25` checks per case **and admin**, outside tx | ❌ M-03 |
| DF-6 | 15-min expiry; `BREAK_GLASS_ENDED` | `break-glass.service.ts:10,27`; `repos/break-glass.repo.ts` `endExpiredOnce` (lazy) | ✅ |

## 5. Logging

- Logger calls in `src`: only `logRequestError` (`with-api.ts:248`) and `logAccess` (`with-api.ts:258`). There are no `console.*` calls in `src`.
- Access log fields: requestId, method, route template (UUIDs → `[id]`, `logger.ts:33-40`), status, latency, userId, role, errorCode. These match the docs/09 §7 allowlist.
- Errors: Prisma-like errors are logged as class + code only, with the message replaced by `"Database error"` (`logger.ts:128-157`).
- Redact paths (`logger.ts:7-30`) match docs/09 §7 one-for-one, plus top-level variants.
- `scripts/retention.ts` uses `console.log` with case IDs and counts only. ✅
- Proved in CI: AC-13 sends canaries through API bodies and finds none in the captured logs.

## 6. Secrets and config

- `ENV_SCHEMA_KEYS` and `.env.example` match exactly (18 keys). All values are placeholders (`change-me-*`, `REPLACE_WITH_…`).
- There are no `NEXT_PUBLIC_*` variables.
- `process.env` in `src`: only `src/server/config/env.ts`. J3-T9 and `scripts/check-process-env.mjs` enforce this.
- Unvalidated reads outside `src`: `scripts/retention.ts:66-75,121` and `prisma/seed.ts:10-17,133` (M-12).
- `npm run check:bundle` → `check:bundle placeholder — not implemented yet (UI workstream)`, exit 0 (M-07).

## 7. Database

- Grants (`prisma/migrations/20251113000001_db_grants`): `sf_app` gets CRUD on business tables, but only `SELECT, INSERT` on `AuditEvent` and `StatusChange`, with `REVOKE UPDATE, DELETE, TRUNCATE` (lines 14-15). Proved in CI by AC-09. ✅
- `sf_migrator`: database owner and schema CREATE (`docker/postgres/init/01-roles.sh:18-21`).
- RLS: `Case` has ENABLE + FORCE RLS, but it's fail-open when `app.role` is unset, and `withUserContext()` has no callers. That matches ADR-005, which is **Proposed** (carried: J14 F-04).
- Retention deletes `StatusChange` rows as `sf_migrator`. That is an append-only exception that docs/06 §8 doesn't record (carried: J14 §4).

## 8. UI side

- Files: `src/app/layout.tsx`, `src/app/page.tsx`, `src/client/index.ts`. There is no `src/components`.
- Scan for `localStorage`/`sessionStorage`/`dangerouslySetInnerHTML`/`process.env`/`console.*`/`@/server` or `@prisma` in client code/role checks: **0 hits**, but only because no UI exists yet.
- Pages reading via `src/server/queries`: n/a. The queries exist (`src/server/queries/{admin,cases,documents}.ts`) but have no consumers.

## 9. Quality snapshot

| Item | Value |
|---|---|
| `tests/unit` | 9 files · 63 `it` + 738 generated matrix cases (780 local, `afc6feb`) |
| `tests/integration` | 10 files · 98 cases |
| `tests/security` | 11 files · 18 cases (CI: 18 passed) |
| `tests/e2e` | **0** |
| CI unit+integration (`main`) | 877 passed, 1 skipped (J2-T4 runs in container job) |
| Policy coverage | 100 % branches (J9-T8, passes) |
| Lint | 0 errors · 60 warnings (mostly `security/detect-object-injection`, `detect-non-literal-fs-filename`) |
| `any` in `src` | 0 |
| TODO/FIXME | 0 · stale "stub J7/J8" comments at `with-api.ts:84-85,161` (M-13) |

## 10. Findings

| ID | Sev | Category | File:line | Problem | Required fix | Owner | Phase |
|---|---|---|---|---|---|---|---|
| M-01 | 🟠 | Delivery | `src/app/**`, `tests/e2e`, `scripts/check-bundle.mjs` | No UI: no pages, no e2e specs, no client API. Friday demo (customer → team → admin walkthrough) and AC-17/AC-18 cannot run | Deliver H-phases against the merged API (`src/server/queries` exist, unused) | Hassan | H1–H15 |
| M-02 | 🟠 | Process | PR #1 (+18,287 / 129 files) | J1–J13 reached `main` inside PR #1 with no review file and no APPROVE; PR #1 had no security checklist filled | For each J1–J13: one-page self-review (what was built, tests, R1–R15 checklist) so Asad can run a retrospective A2; until then mark them "merged, not reviewed" | Junaid | J1–J13 |
| M-03 | 🟡 | Security | `src/app/api/admin/break-glass/route.ts:11` · `src/server/services/break-glass.service.ts:17-25` | No `can("breakglass:start")`; role-array gate → 403 without `ACCESS_DENIED` (R3, R5). Grant uniqueness is per case+admin, not per case (DF-6), and checked outside the tx (two concurrent starts → two grants) | `auth: true` + `can()` + `deny()` (as J14 `requireAdminAction`); enforce one active grant per case inside the tx (or a partial unique index); test: TEAM → 403 + ACCESS_DENIED; second admin on same case → 409 | Junaid | J13 (fix in hardening) |
| M-04 | 🟡 | Security | `src/server/services/cases.service.ts:48` | `createCase` uses `user.role !== "CUSTOMER"` instead of `can(user,"case:create")`; denial not audited (R3, R5) | Call `can()`; on deny write `ACCESS_DENIED`; test TEAM/ADMIN `POST /api/cases` → 403 + audit | Junaid | J11 |
| M-05 | 🟡 | Architecture | `src/app/api/auth/{login,register,logout}/route.ts` (Prisma at `login/route.ts:33,38,63`) | Route handlers use Prisma + audit directly; docs/03 line 115: "Route Handlers → services → policy + repos → Prisma" | Move to `src/server/services/auth.service.ts` (`login`, `register`, `logout`); routes stay thin; no behaviour change, existing J8/AC-15/AC-16 tests must still pass | Junaid | J8 |
| M-06 | 🟡 | Data | `prisma/schema.prisma` vs `docs/01-data-classification.md` | 37 schema fields not in the classification register (e.g. `Session.userAgent`, `Session.lastSeenAt`, `Document.sha256`, `Document.scanStatus`, `BreakGlassGrant.*`, `CaseNote.*`, `AuditEvent.*`). CLAUDE.md rule 2: no field unless in docs/01. `userAgent` is personal data | Propose a docs/01 edit (class + retention per field, or a generic "IDs / timestamps / FKs = Internal" row) for Asad approval | Junaid | J4 / J8 |
| M-07 | 🟡 | Test | `scripts/check-bundle.mjs` · `ci.yml` "Build + bundle check" | `check:bundle` prints "placeholder" and exits 0, so CI shows the AC-17 gate green | Implement the bundle scan (server-only module names, env var names, `sf_session`, canary NID) or make it fail until implemented | Hassan | H-phase (bundle) |
| M-08 | 🟡 | Security | `src/server/services/documents.service.ts:123-125` · `src/server/services/reveal.service.ts:25` | Non-CLEAN download → 403 without `ACCESS_DENIED` (R5). Reveal customer branch decides by hand-rolled role check, not the policy (R3) | Audit the CLEAN denial; express "customer owner gets last-4" through policy (e.g. `case:reveal:last4` or `can(case:read)` + owner check in policy) | Junaid | J12 / J13 |
| M-09 | 🟡 | Release | git history (author emails) | 48 commits carry personal gmail addresses (`junaid.arshad1204@…`, `asadchoudhary79@…`). They become public if the repo is published (DoD: public-release checklist) | Set `git config user.email <id>+<login>@users.noreply.github.com` now; decide before publishing whether to rewrite history | Junaid | Release |
| M-18 | 🟡 | DX / DoD | `README.md:59-61` · `package.json` `db:migrate` · `prisma/schema.prisma:7` | Fresh clone needs undocumented knowledge: migrate/seed are still commented out ("After Prisma lands (phase J4)"), and `npm run db:migrate` uses `DATABASE_URL` = `sf_app`, which only has `USAGE` on the schema (`docker/postgres/init/01-roles.sh:22`), so it cannot create tables. CI works only because it overrides `DATABASE_URL` with the migrator URL (`ci.yml` "Migrate"). DoD: "clone and run with the README only" | Uncomment the steps in order (compose up → migrate → seed → dev); make `db:migrate` use the migrator URL (e.g. `directUrl`/script wrapper); have someone follow the README on a clean machine and record it | Junaid | J4 / J15 |
| M-10 | 🔵 | Quality | `src/app/api/me/route.ts:7` · `admin/users/route.ts` · `health/route.ts` | No query schema, so unknown query keys accepted (R2); `/api/health` has no rate limit | Add an empty strict query schema; default rate limit on health | Junaid | J5 / J8 |
| M-11 | 🔵 | Quality | `documents.service.ts:28-31,62` | 5-file count outside tx (two parallel uploads → 6 files); object PUT before DB row (tx failure leaves an orphan object) | Count inside tx (or DB constraint); delete object on tx failure | Junaid | J12 |
| M-12 | 🔵 | Security | `scripts/retention.ts:66-75,121` · `prisma/seed.ts:10-17` | Scripts read `process.env` without validation (`!` assertions) | Reuse a small Zod schema for script env | Junaid | J14 |
| M-13 | 🔵 | Quality | `src/server/http/with-api.ts:84-85,161` | Comments still say "stub J7/J8" | Update comments | Junaid | J5 |
| M-14 | 🔵 | Docs | `docs/11-backend-implementation-rules.md` | Stale duplicate of `docs/11-implementation-rules.md` (CLAUDE.md points to the latter) | Propose removal (spec owner approves) | Junaid | — |
| M-15 | 🔵 | Docs | `docs/learning-notes/` | Only a README; DoD requires learning notes | Add backend learning notes (policy, withApi, audit fail-closed, CI gates) | Junaid | J15 |
| M-16 | 🔵 | Process | J8 (+896), J11 (+896) excl. lockfile | Phases above the 800-line guidance | Split future phases (e.g. schema vs service vs tests) | Junaid | — |
| M-17 | 🔵 | Release | commit `75cc26a` `docs/qa/ci-evidence.md` | AWS documentation example keys (`AKIA…EXAMPLE`) in history; not real, but trips public scanners | Note in release checklist; optional history rewrite with M-09 | Junaid | Release |

**Carried open (from J14/J15 reviews, not re-counted):**
- J14 F-04, RLS fail-open: ADR-005 Proposed, Asad decides.
- J14 F-17, `case:note` not in docs/06: Asad decides.
- Audit exceptions (zod, effect, deepmerge-ts) expire 2026-12-31.
- J15 F-08: CI fixed key and `:latest` MinIO images.
- J15 F-09: actionlint never runs.
- J15 F-13: e2e skipped. This becomes Medium once H specs exist.
- J15 F-14: CODEOWNERS placeholders, and `main` is unprotected.
- 15 open Dependabot PRs (triaged on GitHub).

## 11. On track

- All 20 docs/10 routes are implemented behind `withApi()`, with role DTOs, `no-store`, strict schemas on all bodies, and the policy enforced in services.
- 18 of the 22 ACs have automated tests that pass in CI. AC-19/AC-20 are proven by red CI runs.
- Supply-chain gates are now real: gitleaks with default rules over the commit range, a GHSA allowlist with expiry, Trivy OS + library, a CodeQL SARIF gate, and SHA-pinned actions.
