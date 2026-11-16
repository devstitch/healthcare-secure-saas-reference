# Phase Review — J14 · Workflow & Admin

| | |
|---|---|
| Branch | `feat/srv-j14-workflow-admin` |
| Commit | Round 3: `dce973c` (fix diff reviewed: `44596f7..dce973c`, 3 commits) · Round 2: `44596f7` (`ae917b6..44596f7`) · Round 1: `ae917b6` (`470afc6..ae917b6`, stacked on J13) |
| Owner | Junaid |
| Reviewer | Asad (via Claude Code, A2) |
| Date | 2026-11-16 |
| Review round | 3 |

> **Scope note:** the J14 phase prompt was not pasted and is not stored in the repo. "Build" items below are taken from the commit message, docs/plan/week-1-plan.md (Thu: "workflow & admin") and the docs/10 endpoints this branch adds. Named tests J14-T1..T14 are taken from `tests/integration/j14-workflow.test.ts`; I could not check them against the phase prompt's list.

## Verdict (round 3): ✅ APPROVE (conditional: merge after Asad's two decisions)

**Summary:** All round-2 items assigned to Junaid are done.

- **F-02:** J14-T16 races APPROVED against REJECTED on 5 cases in parallel and requires exactly one 200, one 409, one StatusChange and one `CASE_STATUS_CHANGED` audit per case.
- **F-05:** J14-T15 makes every S3 delete throw and requires the case and all its documents to survive, with `failedCaseIds = [id]`.
- **F-08:** J14-T13 writes real objects to MinIO and uses HEAD to check that expired keys are gone and kept keys remain.
- **F-17:** ADR-005 is now **Proposed** and listed in `docs/adr/README.md`, and the docs/06 `case:note` edit is reverted.

No Medium or High finding is left for the developer. Merge still waits on two architecture decisions that only Asad can make:

1. **ADR-005 / F-04:** accept the documented fail-open RLS as a Week-1 exception, or ask for fail-closed with a bypass role.
2. **`case:note`:** approve adding it to docs/06 §2/§3. Until then the code enforces an action the spec doesn't list, which is spec drift.

Integration tests were not run here (no Docker). The J15 green run at `64c362b`, which includes these J14 commits, is recorded as passing, but I couldn't open it. Asad should confirm it before merging.

Counts (open, round 3): 🔴 0 · 🟠 0 · 🟡 1 (F-04, Asad decision) · 🔵 9 (F-10, F-11, F-12, F-13, F-15, F-18, F-19, F-20, F-21).

### Round 3 status

| Finding | Status | Evidence |
|---|---|---|
| F-02 🟡 concurrent transitions (test missing) | ✅ Fixed | `j14-workflow.test.ts` J14-T16: 5 parallel APPROVED/REJECTED pairs → `[200, 409]` each, `statusChange.count = 1`, one `CASE_STATUS_CHANGED`, final status = the recorded `to`. Not run (no Docker). See F-21 on how reliably it detects a regression |
| F-04 🟡 RLS fails open / unused | ⏸ Awaiting Asad | Unchanged by design; ADR-005 now **Proposed** (`docs/adr/ADR-005-case-rls-opt-in.md:3`, `docs/adr/README.md:11`). Asad decides (R2-5) |
| F-05 🟡 retention failure path untested | ✅ Fixed | J14-T15: throwing `send` → `failedCaseIds = [id]`, `deletedCases = 0`, case row and document `storageKey`s unchanged. Not run |
| F-08 🟡 bucket deletion not asserted | ✅ Fixed | J14-T13 now `PutObject`s every document key into MinIO, runs `runRetention` with the real S3 client, then asserts HEAD → 404 for expired keys and HEAD → 200 for the 10-day CLOSED and 100-day APPROVED cases. Not run |
| F-17 🟡 spec edited / ADR self-accepted | ✅ Fixed | `34f6020`: docs/06 back to its pre-J14 text (diff is an exact revert); ADR-005 Status = "Proposed (awaiting architecture-review approval)" |
| F-10, F-11, F-12, F-13, F-15, F-18, F-19, F-20 🔵 | ❌ Not fixed (Low, non-blocking) | No changes in `src/` this round |

### Round 3: new findings (diff `44596f7..dce973c`, tests + docs only)

| ID | Severity | Category | File:line | Problem | Owner | Blocks merge? |
|---|---|---|---|---|---|---|
| F-21 | 🔵 Low | Test | `tests/integration/j14-workflow.test.ts` (J14-T16) | Race detection is probabilistic: if the guard were removed, the test fails only when both requests of a pair pass the pre-check before either commits. Running 5 pairs makes that likely but not certain. With the guard in place the result is deterministic (row lock + re-checked `WHERE status`), so the test won't flake when the code is correct. Optional: add a unit test that stubs the pre-read and asserts `updateMany` is called with `{ id, status }` | Junaid | No |

The j11/j12/j13 cleanup changes (`dce973c`) only reorder child-row deletes before `case.deleteMany` (FK order). They don't touch any security behaviour.

---

## Verdict (round 2, history): ❌ REQUEST CHANGES

**Summary:** Fix commit `44596f7` closes the High finding and most Mediums. Admin services now call `can()` and audit every denial. Notes go through `loadAuthorizedCase("case:note")`, so a case the caller can't see returns 404. Transitions use a status-guarded `updateMany`. Audit filters are strictly typed, retention fails closed and is driven by the real script, and the notes endpoint has tests. Four things still block the merge:

- **F-02 and F-05: no tests.** Both fixes are in the code, but no test fails if they are removed. CLAUDE.md requires that test.
- **F-04: RLS still fails open.** The allow-all clause is unchanged, and the developer marked ADR-005 "Accepted" without architecture-review approval (F-17).
- **F-17: spec edited without approval.** `docs/06` was changed directly.
- **F-08: object deletion not checked.** Retention's bucket deletes are never asserted.

Counts (open, round 2): 🔴 0 · 🟠 0 · 🟡 5 (F-02, F-04, F-05, F-08, F-17) · 🔵 8 (F-10, F-11, F-12, F-13, F-15, F-18, F-19, F-20). F-16 fixed: the branch now passes lint and unit tests on its own.

### Round 2 status

| Finding | Status | Evidence |
|---|---|---|
| F-01 🟠 admin services skip `can()` / unaudited denials | ✅ Fixed | `admin.service.ts:18-30` `requireAdminAction()` → `can()` + `deny()` before any lookup, for `case:assign`, `user:manage` and `audit:read`. Self-role-change audited as `user:manage:self` (`admin.service.ts:87-101`). Routes changed from `auth:["ADMIN"]` to `auth:true`, so the unaudited withApi gate is no longer hit. Tests J14-T6 and J14-T8 and the new "non-admin GET /api/admin/audit" test assert `ACCESS_DENIED` actor and reason; AC-07 asserts actor and resource. Not run (no Docker) |
| F-02 🟡 concurrent transitions both commit | ⚠️ Partially fixed | Code fixed: `tx.case.updateMany({ where: { id, status: c.status } })`, `count === 0` → 409 (`transitions.service.ts:74-81`). **No test:** the requested concurrent APPROVED+REJECTED test is missing, so removing the guard would not fail any test |
| F-03 🟡 notes: hand-rolled check, 403 oracle, no audit | ✅ Fixed (spec edit pending, F-17) | `case:note` = ADMIN or assignee (`can.ts:49-50`). `addNote` → `loadAuthorizedCase(user,"case:note")`: unseen → 404 + audit, owner → 403 + audit. J9 matrix row added. Test "J14 notes: owner 403 / B 404 / T2 404 / T1 201 / admin 201" |
| F-04 🟡 RLS fails open + never enabled | ⚠️ Partially fixed | `RLS_ENABLED` added to the env.ts schema and `.env.example`; ADR-005 written. **Not changed:** the fail-open `coalesce(app.role,'')=''` clause and `withUserContext()` still has no callers. ADR-005 is self-marked "Accepted" (F-17). Needs Asad's decision |
| F-05 🟡 retention swallows S3 errors | ⚠️ Partially fixed | Code fixed: per-case skip on any S3 failure, `failedCaseIds`, exit code 1, logs `caseId` + error name only, DB deletes in one tx (`scripts/retention.ts:82-107`). **No test** drives a failing `s3.send` and asserts the case survives. The DeleteObject credential / docs/09 §8 drift (§4) is still open |
| F-06 🟡 audit filters → 500 | ✅ Fixed | `AuditQuery` in `src/shared/schemas/case.ts`: `action` = closed enum, `actorId`/`resourceId` = uuid, `from`/`to` = datetime, `.strict()`. J14-T12 now includes "bad filters → 400". Not run |
| F-07 🟡 INFO_REQUESTED→IN_REVIEW rule | ✅ Fixed | `transitions.service.ts:53-66`: reason or ≥1 document created after the last `INFO_REQUESTED` StatusChange, else 400. Test "INFO_REQUESTED→IN_REVIEW without response or new document → 400", then 200 with a reason. Not run |
| F-08 🟡 J14-T13 doesn't run the script | ⚠️ Partially fixed | J14-T13 now calls the exported `runRetention()`: dry-run leaves the count unchanged; execute removes the 100-day CLOSED case and keeps the 10-day CLOSED and 100-day APPROVED cases. **Missing:** `s3` is a stub returning `{}`, so nothing checks that `DeleteObject` was sent for each `storageKey` (object HEAD → 404, or a recording stub) |
| F-09 🟡 notes untested | ✅ Fixed | See F-03 test. Not run |
| F-10 🔵 inline schemas / no users pagination | ⚠️ Partially fixed | `NoteBody` / `AuditQuery` moved to `src/shared/schemas`. `GET /api/admin/users` still unpaginated, with no query schema |
| F-11 🔵 dead code | ⚠️ Partially fixed | Empty `if`, `void opts`, duplicate length check and `Record<string, unknown>` removed. `export const RLS_ENABLED = false` (`prisma.ts:11`) remains, now a constant that is always false |
| F-12 🔵 notes never in DTOs | ❌ Not fixed | No `notes` in `src/server/dto` (Low; FYI Hassan) |
| F-13 🔵 doc-count outside tx, counts non-CLEAN | ❌ Not fixed | `transitions.service.ts:69-72` unchanged |
| F-14 🔵 hard-coded `sf_app` URL; env not restored | ✅ Fixed | T14 uses `process.env.DATABASE_URL` and restores `RLS_ENABLED` in `finally`; `beforeEach` resets it. New side effect: F-19 |
| F-15 🔵 no last-admin guard | ❌ Not fixed | Open Asad decision (§6 #4) |
| F-16 🟡 J14 red by itself (R9) | ✅ Fixed | `process.env` read moved to `env.ts:175-177` (`isRlsEnabled`), `prisma.ts` re-exports it. On `44596f7`: `npm run lint` 0 errors / 44 warnings, `tsc --noEmit` clean, unit 769 passed / 0 failed incl. J3-T9 (`j3-process-env.test.ts`) |

### Round 2: new findings (diff `ae917b6..44596f7`)

| ID | Severity | Category | File:line | Problem | Owner | Blocks merge? |
|---|---|---|---|---|---|---|
| F-17 | 🟡 Medium | Process | `docs/06-access-control.md:21,38` · `docs/adr/ADR-005-case-rls-opt-in.md:3` | Spec file edited and ADR self-marked **Accepted** in a code PR. CLAUDE.md: "To deviate, write an ADR… and stop for architecture-review approval"; round 1 listed both as Asad decisions | Junaid | Yes (until Asad approves) |
| F-18 | 🔵 Low | Architecture | `src/server/config/env.ts:175-177` | `isRlsEnabled()` reads `process.env.RLS_ENABLED` directly, not the Zod-parsed value, so the new schema entry doesn't control behaviour. Acceptable inside env.ts, but use `getEnv().RLS_ENABLED` (tests can call `resetEnvCache()`) | Junaid | No |
| F-19 | 🔵 Low | Test | `tests/helpers/test-env.ts:25-35` | `applyTestEnv()` now force-overwrites `DATABASE_URL`, S3 and password vars even when the environment sets them, so CI or a developer can't point tests elsewhere and a mismatch is hidden, not reported | Junaid | No |
| F-20 | 🔵 Low | Security | `src/app/api/admin/**/route.ts` | Dropping `auth:["ADMIN"]` leaves the service `can()` as the only admin gate. That's correct per docs/03 §5 step 8, but any new admin service that forgets `requireAdminAction()` is open to every logged-in user. Suggest a unit test that enumerates `src/app/api/admin/**` and asserts a CUSTOMER gets 403 on each | Junaid | No |

---

## Round 1 verdict (history): ❌ REQUEST CHANGES

**Summary:** The status machine is wired correctly through `loadAuthorizedCase` + `canTransition()`. Wrong-role transitions return 403 and write `ACCESS_DENIED`, and state change, `StatusChange` and audit share one transaction. The admin endpoints and the notes endpoint skip the policy layer: denials on them are never audited, notes leak case existence with 403 instead of 404, and concurrent transitions can both commit. Counts: 🔴 0 · 🟠 1 · 🟡 9 · 🔵 6. The branch is also red on its own (lint + J3-T9, F-16).

## 1. Phase checklist

| Item (from phase "Build") | Status | Evidence (file:line) |
|---|---|---|
| `POST /api/cases/:id/transitions`: state machine + role, 403/409, reason rules, StatusChange + audit in one tx | ⚠️ Partial | `src/server/services/transitions.service.ts:24-90`. Race on concurrent transitions (F-02). INFO_REQUESTED→IN_REVIEW condition not enforced (F-07) |
| `POST /api/cases/:id/notes`: Team (assigned) / Admin | ⚠️ Partial | `src/server/services/admin.service.ts:160-182`. Bypasses policy, 403 vs 404 leak, no denial audit (F-03). No tests (F-09). Notes never readable (F-12) |
| `POST /api/admin/cases/:id/assign`: active TEAM only, `CASE_ASSIGNED` | ✅ Done (see F-01) | `admin.service.ts:16-43` |
| `GET /api/admin/users`: no `passwordHash` | ✅ Done | `admin.service.ts:45-55` |
| `PATCH /api/admin/users/:id`: target ≠ self, `USER_ROLE_CHANGED` / `USER_DEACTIVATED`, sessions invalidated | ✅ Done (see F-01) | `admin.service.ts:57-112` |
| `GET /api/admin/audit`: filters, size cap, no mutate route | ⚠️ Partial | `src/app/api/admin/audit/route.ts:9-16`. Filters not validated → 500 (F-06) |
| Retention job (docs/01: delete DB rows **and** bucket objects in one job) | ⚠️ Partial | `scripts/retention.ts:53-70`. S3 errors swallowed (F-05) |
| Case RLS + `withUserContext()` (docs/06 §8, stretch) | ⚠️ Partial | `prisma/migrations/20251116000000_rls_cases/migration.sql:9-14`. Fails open and is never enabled in the app (F-04) |
| Done when: "Role-checked status machine and notes, admin assign/users/audit, 90-day retention job, defence-in-depth Case RLS" (commit message; phase prompt not available) | ❌ | Notes not role-checked via policy; RLS inactive outside one test; retention untested (F-08) |

## 2. Test results

**Round 3 (`dce973c`):** fresh `npm ci` · `npm run lint` ✅ 0 errors, 44 warnings · `npm run typecheck` ✅ clean · unit project ✅ 769 passed, 0 failed (8 files) · integration **Not verified** (no Docker).

**Round 2 (`44596f7`):** `npm run lint` ✅ 0 errors, 44 warnings · `npm run typecheck` ✅ clean · unit project ✅ 769 passed, 0 failed (8 files; J3-T9 passes) · integration project **Not verified**: Docker Desktop still not running on the review machine, so the J14 tests above were read, not run. `docs/qa/ci-evidence.md` on J15 links a green CI run (`43838951345`), but the repo is private and `gh` is not authenticated here, so I could not open it. Junaid: paste the `npm test` integration summary for `44596f7` into the PR.

**Round 1 (`ae917b6`):** `npm run lint` ❌ 2 errors (R9 `no-restricted-properties`, `src/server/db/prisma.ts:10,14`), 47 warnings · `npm run typecheck` ✅ clean · `npm test` (unit project) ❌ 726 passed, 1 failed (J3-T9 "no file outside the allowed list reads process.env" → `src/server/db/prisma.ts`) · integration project **Not verified** · `npm run test:security` n/a for J14

**Not verified:** `tests/integration/**` needs Postgres + MinIO. Docker Desktop was not running on the review machine (`open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified`), so J14-T1..T14 were reviewed by reading them, not by running them. Junaid: please paste the `npm test` output against `docker:test:up` into the PR.

| Test (named in phase) | Result | Note |
|---|---|---|
| J14-T1 customer SUBMITTED→APPROVED → 403 + ACCESS_DENIED | ⚠️ Weak assertion (not run) | Checks *an* ACCESS_DENIED exists; does not check actor/resource or that status is unchanged |
| J14-T2 assigned TEAM SUBMITTED→IN_REVIEW → 200 + StatusChange + audit | Not run · assertions OK | |
| J14-T3 TEAM DRAFT→APPROVED → 409 | Not run · assertions OK | |
| J14-T4 IN_REVIEW→APPROVED without reason → 400 | Not run · assertions OK | |
| J14-T5 DRAFT→SUBMITTED zero documents → 409 | Not run · assertions OK | |
| J14-T6 TEAM calls assign → 403 | ⚠️ Weak assertion (not run) | Status only; no "assignedToId unchanged", no ACCESS_DENIED (F-01) |
| J14-T7 assign to CUSTOMER or inactive user → 400/409 | ⚠️ Weak assertion (not run) | Only the CUSTOMER case; the inactive-TEAM case is not exercised; accepts either status |
| J14-T8 ADMIN PATCH own role → 403 | ⚠️ Weak assertion (not run) | No "role unchanged", no ACCESS_DENIED |
| J14-T9 role change invalidates sessions | ⚠️ Weak assertion (not run) | Does not assert 200 or `USER_ROLE_CHANGED`. Deactivation path untested |
| J14-T10 users never returns passwordHash | Not run · OK | Could also assert no `$argon2id$` substring |
| J14-T11 no PUT/PATCH/DELETE audit route | Not run · OK (static) | DB-level rejection is covered in J15 AC-09 |
| J14-T12 audit filters + size cap | Not run · assertions OK | Add invalid `action`/`from` cases (F-06) |
| J14-T13 retention dry-run / real run | ⚠️ Weak assertion (not run) | Does not run `scripts/retention.ts`: it re-implements the deletes inline. No dry-run, bucket-object or "only expired" assertions (F-08) |
| J14-T14 RLS raw query in A's context hides B's cases | Not run · partial | Does not cover the unset-context case, which fails open (F-04). Leaves `process.env.RLS_ENABLED="true"` set |
| *(missing)* notes endpoint: customer / unassigned TEAM / assigned TEAM / admin | ❌ Missing | R11: endpoint has no attack test (F-09) |

## 3. Findings

| ID | Severity | Category | File:line | Problem | Owner | Blocks merge? |
|---|---|---|---|---|---|---|
| F-01 | 🟠 High | Security | `src/server/services/admin.service.ts:16,57,63` · `src/server/http/with-api.ts:168-170` | Admin endpoints skip `can()` and never audit denials: TEAM self-assign and admin self-role-change attempts leave no `ACCESS_DENIED` | Junaid | Yes |
| F-02 | 🟡 Medium | Security | `src/server/services/transitions.service.ts:24,62-66` | Status read outside the transaction; update by `id` only → two concurrent decisions both commit | Junaid | Yes |
| F-03 | 🟡 Medium | Security | `src/server/services/admin.service.ts:169-174` | Notes: hand-rolled role check, non-owner CUSTOMER gets 403 (existence oracle), no `ACCESS_DENIED` | Junaid | Yes |
| F-04 | 🟡 Medium | Architecture | `prisma/migrations/20251116000000_rls_cases/migration.sql:10` · `src/server/db/prisma.ts` | RLS policy fails open when `app.role` is unset, and no service calls `withUserContext()` → RLS never applies to app traffic | Junaid | Yes (or ADR) |
| F-05 | 🟡 Medium | Security | `scripts/retention.ts:53-70` | S3 delete errors swallowed, then DB rows (incl. `storageKey`) deleted → orphaned PII objects nobody can find. Needs DeleteObject, while docs/09 §8 scopes the key to put/get | Junaid | Yes |
| F-06 | 🟡 Medium | Quality | `src/app/api/admin/audit/route.ts:10-15` | `action`, `from`, `to`, `resourceId` are free strings → Prisma throws → 500 instead of 400 (R2) | Junaid | Yes |
| F-07 | 🟡 Medium | Architecture | `src/server/services/transitions.service.ts:47-55` | INFO_REQUESTED→IN_REVIEW "response or new document" condition (docs/10 §4) not enforced | Junaid | Yes (or Asad decision) |
| F-08 | 🟡 Medium | Test | `tests/integration/j14-workflow.test.ts:269-297` | J14-T13 does not execute the retention script; stated behaviour is not asserted | Junaid | Yes |
| F-09 | 🟡 Medium | Test | — | `POST /api/cases/:id/notes` has no test at all (R11) | Junaid | Yes |
| F-10 | 🔵 Low | Architecture | `src/app/api/admin/audit/route.ts:9` · `src/app/api/cases/[id]/notes/route.ts:11` · `src/app/api/admin/users/route.ts:7` | `AuditQuery` / `NoteBody` defined inline, not in `src/shared/schemas`. `GET /api/admin/users` has no query schema and no pagination | Junaid | No |
| F-11 | 🔵 Low | Quality | `transitions.service.ts:44-46` · `admin.service.ts:125,166,175-177` · `prisma.ts` `RLS_ENABLED` | Dead code: empty `if` block, `void opts`, duplicate length check, a `@deprecated` export introduced in the same phase, `Record<string, unknown>` where-clause | Junaid | No |
| F-12 | 🔵 Low | Architecture | `src/server/dto/case-views.ts` | Notes are write-only: `cases.repo` loads `notes` but no Team/Admin DTO maps `internalNotes` (docs/06 §7) | Junaid | No |
| F-13 | 🔵 Low | Quality | `transitions.service.ts:57-60` | ≥1-document check runs outside the transaction and counts non-CLEAN documents | Junaid | No |
| F-14 | 🔵 Low | Test | `tests/integration/j14-workflow.test.ts:300,306-309` | Hard-coded `sf_app` URL with password as fallback (R9 pattern also in `tests/helpers/test-env.ts`). `RLS_ENABLED` not restored after T14 | Junaid | No |
| F-15 | 🔵 Low | Security | `admin.service.ts:57-112` | No guard against demoting or deactivating the last active ADMIN (not in spec; see open question) | Junaid | No |
| F-16 | 🟡 Medium | Architecture | `src/server/db/prisma.ts:10,14` | `process.env.RLS_ENABLED` read outside env.ts (R9): `npm run lint` has 2 errors and J3-T9 fails on this branch. J15 moves it to env.ts, but J14 must be green by itself | Junaid | Yes |

### F-01 🟠 High — Admin endpoints bypass policy; denials are not audited (R3, R5 · AC-07, AC-09)
**Evidence**
```ts
// with-api.ts:168 — role gate throws before any service runs; nothing is audited
if (Array.isArray(authOpt) && !authOpt.includes(user.role)) { throw new ForbiddenError(); }
// admin.service.ts:63 — self-role-change denial, also unaudited
if (actor.id === targetId) throw new ForbiddenError();
```
`assignCase`, `updateUser`, `listUsers` and `listAudit` never call `can(user, "case:assign" | "user:manage" | "audit:read")`. docs/03 §5 step 8 ("service: load resource → `can()`; deny → audit `ACCESS_DENIED`") is skipped. docs/06 §6: "Every denial is audited as `ACCESS_DENIED`".

**Attack / reproduction** (from the code; not executed, see §2)
```http
POST /api/admin/cases/<case-uuid>/assign
Cookie: sf_session=<redacted: TEAM T1>
Origin: http://localhost:3000
Content-Type: application/json

{"assigneeId":"<T1 uuid>"}
```
→ 403 `FORBIDDEN`, and **no** `AuditEvent` row. Same for `PATCH /api/admin/users/<own id>` `{"role":"CUSTOMER"}` as Admin X. Privilege-escalation attempts don't appear in the audit viewer that docs/09 §6 says must highlight `ACCESS_DENIED`.

**Required fix:** In each admin service, call `can()` with the documented action first. On deny, write `ACCESS_DENIED` (`resourceType` = `case`/`user`/`audit`, reason = action) in its own transaction, then throw 403. Also audit the withApi role-gate denial: either make the gate call the shared `deny()` helper, or drop role arrays and rely on the service check. Keep the withApi gate as a coarse first filter if you want, but it must audit.

**Test to add:** `AC-07 team self-assign is denied and audited (ACCESS_DENIED, actor=T1, resource=case)` · `AC-09 admin self-role-change is denied and audited` · `J14 non-admin GET /api/admin/audit → 403 + ACCESS_DENIED`.

### Medium findings: required fixes

- **F-02:** Inside the transaction use `tx.case.updateMany({ where: { id, status: c.status }, data: { status: to } })`. If `count === 0`, throw `InvalidTransitionError`. Test: `J14 concurrent APPROVED+REJECTED → exactly one 200, one 409, one StatusChange`.
- **F-03:** Add `case:note` to the action catalogue (needs a docs/06 §2 edit; see Spec drift). Implement it in `can()` as `ADMIN || assignee`, and use `loadAuthorizedCase(user, "case:note", id, opts)`. That gives 404 for invisible cases (Customer B, T2), 403 for the owner, and `ACCESS_DENIED` in both cases. Reproduction: as Customer B, `POST /api/cases/<A's case>/notes {"body":"x"}` returns 403 for an existing id and 404 for a random id, so the case's existence leaks.
- **F-04:** Remove the `coalesce(...,'') = ''` allow-all branch so the policy fails closed. Then either (a) route all Case reads and writes through `withUserContext()` and enable it by default, with retention and seed using an explicit bypass role, or (b) write an ADR that records RLS as "test-only, off" for Week 1 and correct the release notes ("optional Case RLS"). Also add `RLS_ENABLED` to the env.ts Zod schema and `.env.example`.
- **F-05:** Collect failed keys, skip DB deletion for any case whose objects were not deleted, log only `caseId` + error code, and exit non-zero on any failure. Run the per-case DB deletes in one transaction. Use a separate retention credential with `s3:DeleteObject` and record it in docs/09 §8 (proposed edit).
- **F-06:** Move `AuditQuery` to `src/shared/schemas`, with `action: AuditActionEnum`, `from`/`to: z.string().datetime()`, `resourceId: z.string().uuid()`. Test: `GET /api/admin/audit?action=NOPE` and `?from=garbage` → 400 `VALIDATION_FAILED`.
- **F-07:** Require `reason` (the customer's response) or ≥1 document created after the latest `INFO_REQUESTED` StatusChange. If Asad decides otherwise, record the decision in docs/10.
- **F-08:** Export `runRetention({ execute, now, prisma, s3 })` from the script and call it from the test. Assert: dry-run leaves the row count unchanged; execute removes the expired CLOSED case **and** its MinIO object (HEAD → 404); a CLOSED case updated 10 days ago and an APPROVED case 100 days old both survive.
- **F-09:** Add `J14 notes: customer owner 403 / customer B 404 / T2 404 / T1 201 / admin 201`, each denial with `ACCESS_DENIED`.

## 4. Spec drift

| Drift | ADR needed? |
|---|---|
| RLS policy adds a fail-open "context unset → allow all" clause; docs/06 §8 policy has none. RLS is off unless `RLS_ENABLED=true`, which no environment sets (F-04) | **Yes** (or remove the clause) |
| Notes authorization uses an action that does not exist in the docs/06 §2 catalogue (F-03) | Spec edit: add `case:note` (Asad to approve) |
| Retention deletes `status_changes` (declared append-only in docs/06 §8) and needs S3 DeleteObject (docs/09 §8 says put/get only) (F-05) | **Yes**: retention credential + append-only exception for retention |
| Retention deletions are not audited; docs/09 §6 catalogue has no retention action | Asad decision (see Action items) |

## 5. What's good 👍
- `canTransition()` keeps the 403 (wrong role) / 409 (wrong state) split exactly as docs/10 §4 specifies, and the service reuses `loadAuthorizedCase` for 404s.
- State change, `StatusChange` row and `CASE_STATUS_CHANGED` audit are written in one `$transaction`.
- `updateUser` builds the Prisma `data` object field by field (no body spread) and invalidates all target sessions on role change or deactivation.
- Admin user and audit responses are explicit DTOs; `passwordHash` and `ip` are never returned.

## 6. Action items

| # | Owner | Action | Blocks merge? |
|---|---|---|---|
| 1 | Junaid | Fix F-01..F-09 and F-16 (branch must pass lint + J3-T9 by itself), and add the tests named above | Yes |
| 2 | Junaid | Paste real `npm test` output (with `docker:test:up`) into the PR | Yes |
| 3 | Junaid | F-10..F-15 | No |
| 4 | Asad | Decide: add `case:note` to docs/06 §2; INFO_REQUESTED response rule (F-07); retention audit action + credential; last-admin guard (F-15) | Yes for F-03/F-07 |
| 5 | Hassan | FYI: notes cannot be displayed until F-12 adds `notes` to Team/Admin DTOs. Admin audit filters will return 400 for bad `action`/date values after F-06, so send ISO datetimes | No |

**Re-review (round 1):** push fixes for F-01..F-09 with the named tests, plus real `npm test` output against the test DB, then run A2 again for J14.

### Round 2 action items

| # | Owner | Action | Blocks merge? |
|---|---|---|---|
| R2-1 | Junaid | F-02: add `J14 concurrent APPROVED+REJECTED → one 200, one 409, one StatusChange` (two `callRoute` calls inside `Promise.all`) | Yes |
| R2-2 | Junaid | F-05: add `J14 retention keeps the case when an S3 delete fails` (stub `send` rejects → `failedCaseIds=[id]`, case + documents still present) | Yes |
| R2-3 | Junaid | F-08: assert each expired document's `storageKey` was deleted (recording stub or MinIO HEAD → 404) | Yes |
| R2-4 | Junaid | F-17: set ADR-005 to **Proposed**, and revert or hold the docs/06 edit until Asad approves | Yes |
| R2-5 | Asad | Decide ADR-005 (keep the fail-open clause as a documented Week-1 exception, or fail closed with a bypass role) and approve or reject the `case:note` edit to docs/06 §2/§3 | Yes (F-04, F-17) |
| R2-6 | Junaid | Paste the integration `npm test` summary for `44596f7` | Yes |
| R2-7 | Junaid | F-10, F-11, F-12, F-13, F-18, F-19, F-20 | No |

**Re-review (round 2):** push R2-1..R2-4 and R2-6. Once Asad decides R2-5, run the A2 re-review again for J14 (round 3).
