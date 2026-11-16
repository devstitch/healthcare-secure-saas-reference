# Phase Review: Week-1 audit fixes (PR #25)

| | |
|---|---|
| Branch | `feat/srv-w1-audit-fixes` |
| Commit | `17b9bd8` (diff reviewed: `bfd4bca..17b9bd8`, 8 commits, 39 files, +1154/−212) |
| Owner | Junaid |
| Reviewer | Asad (via Claude Code) |
| Date | 2026-11-16 |
| Review round | 1 |
| Source findings | `docs/review/midweek-audit.md` M-02..M-09, M-18 |

## Verdict: ✅ APPROVE (conditional: Asad decides M-06 D1–D3)

**Summary:** Every finding assigned to Junaid in the audit's blocking set is fixed, and each code fix has a named test that fails if the control is removed. The PR description says each was mutation-checked; I confirmed the tests are targeted and named.

- **Policy helpers.** The new `assertCan()` / `denyAccess()` move role-level decisions and late denials into `src/server/policy`, with an audited 403.
- **Break-glass (M-03).** It now goes through `can("breakglass:start")` and enforces one active grant **per case**. The check and the insert run in one transaction holding `SELECT … FOR UPDATE` on the case.
- **Auth routes (M-05).** They are thin wrappers over `auth.service.ts`, and M05-T1 keeps Prisma, repos and the audit writer out of every route file.
- **Fresh clone (M-18).** `db:migrate` runs as `sf_migrator` through one script that CI also uses, and the README quick start is correct.
- **Docs (M-02, M-06).** Retroactive self-reviews exist for J1–J13, and M-06 is correctly delivered as a proposal without editing docs/01.

Counts (new, this round): 🔴 0 · 🟠 0 · 🟡 0 · 🔵 4.

## 1. Status of audit findings

| Finding | Status | Evidence |
|---|---|---|
| M-02 🟠 J1–J13 unreviewed | ✅ Fixed (docs) | `docs/review/self-review/J1.md … J13.md` + index; one page each: built / named tests / R1–R15 / gaps. Asad can now run retrospective A2s from them |
| M-03 🟡 break-glass bypasses policy; per-admin grant; race | ✅ Fixed | `break-glass/route.ts` `auth: true`; `break-glass.service.ts` `assertCan("breakglass:start")` → `loadAuthorizedCase` (404 audited) → tx with `FOR UPDATE` + per-case active check. Tests J13-T12 (TEAM 403 + ACCESS_DENIED), J13-T13 (second admin 409), J13-T14 (5 concurrent rounds → `[201, 409]`, exactly one grant) |
| M-04 🟡 `createCase` hand-rolled role check | ✅ Fixed | `cases.service.ts` `assertCan("case:create")`; duplicate route-level check removed. Test J11-T16 |
| M-05 🟡 auth logic in route handlers | ✅ Fixed | `src/server/services/auth.service.ts` (`login`, `register`, `logout`); routes only parse, call, set cookie. M05-T1 (no route imports Prisma/repos/audit writer), M05-T2. Behaviour unchanged (AC-15/16 pass) |
| M-06 🟡 37 fields not classified | ⏸ Proposal, awaiting Asad | `docs/review/M-06-docs01-field-register-proposal.md`: 42 rows + decisions D1 (IP → PII), D2 (userAgent → PII), D3 (free-text reasons). docs/01 not edited (correct) |
| M-08 🟡 non-CLEAN download unaudited; reveal owner branch hand-rolled | ✅ Fixed | `documents.service.ts` `denyAccess(…, "scan_status:<s>")`; `src/server/policy/reveal.ts` `revealModeFor()` (FULL / LAST4 / DENY, pure); DENY audited. Tests J12-T13, J13-T15, J9 reveal-mode units |
| M-09 🟡 personal author emails | ⚠️ Partially fixed | All 8 PR commits use `53531140+junaid52@users.noreply.github.com`. History on `main` unchanged; rewrite needs a force-push → Asad decision (N-02) |
| M-18 🟡 fresh clone / migrate as `sf_app` | ✅ Fixed | `scripts/db-migrate.mjs` (uses `DATABASE_MIGRATOR_URL`, refuses non-`sf_migrator`, never prints URL); `package.json` + CI "Migrate" both call it; README quick start rewritten; `docker:test:up` fixed for one-shot `minio-init`. Tests M18-T1, M18-T2. CI log shows `npm run db:migrate` applying migrations |
| M-01, M-07 | n/a | Hassan (UI) |
| M-10..M-17 🔵 | ❌ Not started | Junaid had no list: `midweek-audit.md` was not yet committed (N-03, our side) |

## 2. Test results

| Check | Result |
|---|---|
| `npm run lint` (local, `17b9bd8`) | ✅ 0 errors, 62 warnings |
| `npm run typecheck` (local) | ✅ clean |
| Unit (local) | ✅ 11 files, 787 passed |
| `check-process-env` (J3-T9) | ✅ "process.env confined to allowlisted files" |
| CI `test` job (run `43867124916`) | ✅ unit+integration 21 files, **890 passed, 1 skipped**; security 11 files, **18 passed**; `npm run db:migrate` used; audit gate ok |
| CI `secrets` / `container` / `analyze` | ✅ gitleaks "no leaks found"; Trivy + J2-T4 ✅; CodeQL ✅ |

Local integration/security not run (no Docker); CI results above opened with `gh`.

## 3. New findings

| ID | Sev | Category | File:line | Problem | Required fix | Owner | Blocks? |
|---|---|---|---|---|---|---|---|
| N-01 | 🔵 Low | Quality | `src/server/services/auth.service.ts` `register()` catch | Pre-existing behaviour, moved as-is: every non-`AppError` exception (DB outage, timeout) is swallowed and the user gets "201 ok", and nothing is logged | Swallow only the unique-constraint race (`Prisma P2002`); rethrow everything else so the error contract + error log apply | Junaid | No |
| N-02 | 🔵 Low | Release | git history on `main` | Old commits keep personal emails (M-09 remainder) | Asad: decide before any public release (rewrite + force-push, or accept); enable GitHub "Block command line pushes that expose my email" | Junaid | No |
| N-03 | 🔵 Low | Process | `docs/review/midweek-audit.md` | Audit file not committed, so the developer could not see M-10..M-17 | Commit the audit/sign-off/workflow files (reviewer side) | Junaid | No |
| N-04 | 🔵 Low | Security | `src/server/http/with-api.ts:168-170` | `auth: [roles]` still throws an unaudited 403. No route uses it now, but nothing stops a new one | Remove the role-array option or make it call `deny()`; or extend M05-T1 to fail on `auth: [` in any route | Junaid | No |

## 4. What's good 👍

- `assertCan()` / `denyAccess()` give one audited way to refuse. Fewer chances to forget `ACCESS_DENIED` in new code.
- J13-T14 tests the race honestly: 5 rounds × 2 concurrent admins, asserts `[201, 409]`, one grant and one audit row per round.
- M05-T1 is an architecture test. It enforces the docs/03 layer rule mechanically for every route.
- `db-migrate.mjs` refuses to run as `sf_app` and never prints the connection URL.
- Self-reviews are honest. Gaps are recorded per phase, not hidden.

## 5. Action items

| # | Owner | Action | Blocks merge? |
|---|---|---|---|
| 1 | Asad | Decide M-06 D1/D2/D3, then Junaid applies the docs/01 rows + schema comments | Yes for M-06 only (rest can merge) |
| 2 | Asad | Commit `midweek-audit.md`, `week-1-signoff.md`, `workflow-status.md` so M-10..M-17 are visible | No |
| 3 | Junaid | N-01, N-04, then M-10..M-17 in a follow-up PR | No |
| 4 | Asad | Retrospective A2 for J1–J13 using `docs/review/self-review/` | No |
| 5 | Asad | Decide history rewrite for author emails (N-02) | No |
