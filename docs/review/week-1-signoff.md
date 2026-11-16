# Week 1 Sign-off: Architecture, Quality & Security

| | |
|---|---|
| Release candidate | `main` at `bfd4bca` |
| Reviewer | Asad (via Claude Code) |
| Date | 2026-11-16 |
| Related | `docs/review/midweek-audit.md` (M-01..M-18) · `docs/review/workflow-status.md` · `J14-review.md` · `J15-review.md` |

## Decision: ❌ NO-GO for the Week-1 release / full demo · ✅ GO for the backend (server workstream)

The server workstream meets its part of the Definition of Done:

- All 20 contract routes are implemented.
- 18 attack tests pass in CI, and AC-19/AC-20 are proven by red CI runs.
- All supply-chain gates are real and green.
- No 🔴 findings.

The release as a whole is **NO-GO** because the UI workstream has not started:

- no pages and no e2e specs;
- `check:bundle` is a placeholder;
- AC-17 and AC-18 have no tests;
- the demo walkthrough needs screens.

Also open: J1–J13 were never reviewed (M-02), and the README isn't enough for a fresh clone (M-18).

**To turn this into a GO:**
1. Hassan ships the H-phases, with e2e covering AC-18 and a working `check:bundle` for AC-17.
2. Junaid fixes M-03, M-04 and M-18 and delivers the J1–J13 self-reviews.
3. Asad decides ADR-005 and `case:note`, and protects `main`.

## 1. Fresh clone check

| Step | Result | Note |
|---|---|---|
| `npm ci` | ✅ | 510 packages, 4–5 min (run 3× on the review machine) |
| `docker compose up -d db minio minio-init` | **Not verified** | Docker Desktop not running on the review machine |
| `db:migrate` | ⚠️ Needs undocumented knowledge | README has it commented out; `db:migrate` uses `sf_app` (no CREATE). Works only with `DATABASE_URL=$DATABASE_MIGRATOR_URL` like CI does (M-18) |
| `db:seed` | ⚠️ Commented out in README | `prisma/seed.ts` itself picks the migrator URL; refuses `NODE_ENV=production` ✅ |
| `npm run build` | ⚠️ Needs a full env | Without env the build stops at page-data collection (env.ts validation, intended). README doesn't say `build` needs `.env` |

## 2. Checks (real output)

| Check | Local (`afc6feb` = `main` code) | CI on `main` (`bfd4bca`, run `43856669111`) |
|---|---|---|
| `npm run lint` | ✅ 0 errors, 60 warnings | ✅ |
| `npm run typecheck` | ✅ clean | ✅ |
| Unit | ✅ 780 passed (9 files) | ✅ unit+integration: 19 files, **877 passed, 1 skipped** |
| `npm run test:security` | Not run (no Docker) | ✅ 11 files, **18 passed** |
| Playwright e2e | — (0 specs) | ⏭ "No e2e specs yet (UI workstream) — skipping" |
| `npm run build` | ✅ (with CI env) | ✅ |
| `npm run check:bundle` | ⚠️ "placeholder — not implemented yet", exit 0 | ⚠️ same |
| gitleaks (commit range) | — | ✅ "no leaks found" (`8efc7fa..bfd4bca`) |
| npm audit gate | ✅ 0 critical; 3 GHSA exceptions | ✅ |
| Trivy (OS + library) | — | ✅ container job success |
| J2-T4 non-root image | — | ✅ "J2-T4 passed against secureflow:ci" |
| CodeQL + SARIF gate | — | ✅ (run `43856669218`) |

## 3. Phase reviews in `docs/review/`

| Phases | Review | Verdict |
|---|---|---|
| J14 | `J14-review.md` | ✅ APPROVE (round 3, conditional) |
| J15 | `J15-review.md` | ✅ APPROVE (round 3, conditional) |
| J1–J13 | **none** | Merged inside PR #1 without review (M-02) |
| H1–H15 | **none** | Not started |

## 4. AC dashboard

| AC | Test / evidence | Result |
|---|---|---|
| AC-01 | `idor.cases.test.ts` "AC-01 Customer A GET /api/cases/{B} → 404 + ACCESS_DENIED" | ✅ CI |
| AC-02 | "AC-02 Customer A list returns only A's cases across all pages" | ✅ CI |
| AC-03 | `idor.documents.test.ts` "AC-03 … download URL for B's document → 404" | ✅ CI |
| AC-04 | "AC-04 Team T2 opens a case assigned to T1 → 404" | ✅ CI |
| AC-05 | `mass-assignment.test.ts` "AC-05 … role/ownerId/status/assignedToId → 400; DB unchanged" | ✅ CI |
| AC-06 | `status-abuse.test.ts` "AC-06 … SUBMITTED → APPROVED → 403 + ACCESS_DENIED" | ✅ CI |
| AC-07 | `privilege-escalation.test.ts` "AC-07 Team member calls assign endpoint → 403" (+ audit) | ✅ CI |
| AC-08 | "AC-08 Admin requests document download URL without break-glass → 403" | ✅ CI |
| AC-09 | "AC-09 Admin changes own role → 403; no audit mutate route exports" | ✅ CI |
| AC-10 | `files.test.ts` "AC-10 expired signed download URL is denied by storage" | ✅ CI |
| AC-11 | `upload-abuse.test.ts` "AC-11 upload .exe-as-pdf / oversized / 6th file / SVG script" | ✅ CI |
| AC-12 | "AC-12 path-traversal filename stored under random key" | ✅ CI |
| AC-13 | `log-leakage.test.ts` "AC-13 captured logs contain no canary NID, email, password, token, or cookie" | ✅ CI |
| AC-14 | `error-leakage.test.ts` "AC-14 malformed JSON, invalid UUID, forced DB error → contract only" | ✅ CI |
| AC-15 | `session.test.ts` "AC-15 session cookie after logout or expiry → 401" | ✅ CI |
| AC-16 | "AC-16 20+ failed logins from one IP → 429 with generic message" | ✅ CI |
| AC-17 | `check:bundle` (placeholder) | ❌ not implemented (Hassan) |
| AC-18 | Playwright `xss.spec.ts` | ❌ missing (Hassan) |
| AC-19 | Red run `43848288013` (`github-pat` + `sf-canary-secret`) | ✅ CI evidence (opened with `gh`: `secrets=failure`) |
| AC-20 | Red run `43848296522` (lodash GHSA "not allowlisted") | ✅ CI evidence (`test=failure`) |
| AC-21 | `session.test.ts` "AC-21 deactivated user keeps using existing session → 401" | ✅ CI |
| AC-22 | `reveal.test.ts` "AC-22 reveal without reason → 400; with reason → value + FIELD_REVEALED" | ✅ CI |

**20 / 22 passing** (18 automated tests + 2 CI evidence runs). AC-17 and AC-18 are UI.

## 5. Route inventory re-run

20/20 docs/10 routes are behind `withApi()` with auth, schema (body/params), role DTOs and audit as specified. **Not zero gaps:** two routes don't use the policy module for their decision (`POST /api/admin/break-glass` M-03, `POST /api/cases` M-04), and three GET routes have no query schema (M-10). Details: `midweek-audit.md` §2.

## 6. ASVS mapping

The evidence column in `docs/08-asvs-mapping.md` is filled with real file paths and test names (see that file).

## 7. Definition of Done (docs/plan/week-1-plan.md)

| DoD item | Status | Evidence |
|---|---|---|
| AC-01..AC-22 pass as automated tests in CI | ⚠️ 20/22 | §4; AC-17/AC-18 missing (M-01, M-07) |
| Every Route Handler uses `withApi()` (auth, schema, policy); every page reads via `src/server/queries` | ⚠️ | All routes use `withApi()`; policy bypass in M-03/M-04; no pages yet |
| Every data-model field in the classification register | ❌ | 37 fields missing (M-06) |
| No PII/secrets in logs (AC-13) or client bundles (AC-17) | ⚠️ | AC-13 ✅; AC-17 placeholder |
| CI runs secret scan, SAST, dependency, container, tests, attack suite, e2e on every PR | ⚠️ | All ✅ except e2e (skipped, no specs) |
| Docs 00–12, ≥ 4 ADRs, checklists, learning notes | ⚠️ | Docs 00–12 ✅ (+ stale duplicate docs/11, M-14); ADR-001..004 Accepted, ADR-005 Proposed ✅; checklists ✅; learning notes = README only (M-15) |
| New developer can clone and run with the README only | ❌ | M-18 |
| Public-release checklist signed off | ❌ | §8 |

## 8. Public-release checks

| Check | Result |
|---|---|
| gitleaks full history | CI scans commit ranges; the round-2 AC-19 run scanned `da55097..4246dc0` (whole project history) and found only the two planted secrets. Local full-history run not possible (gitleaks binary download blocked on the review machine) |
| `.env` files in history | None; only `.env.example` (placeholders) |
| Real-looking emails / phones / IDs in tracked files | None found (only `*.example.test` addresses and `noreply`) |
| Internal URLs / private IPs | None found |
| Commit author emails | 48 commits with personal gmail addresses (M-09) |
| Key-like strings in history | AWS documentation example keys in `75cc26a` (not real; M-17); synthetic canary in `3e375a0` (fingerprint-ignored) |

## 9. Open findings (blocking release)

| ID | Sev | Owner | Item |
|---|---|---|---|
| M-01 | 🟠 | Hassan | UI / e2e / demo screens not started |
| M-02 | 🟠 | Junaid | J1–J13 merged without review (self-reviews → retro A2) |
| M-03 | 🟡 | Junaid | Break-glass bypasses policy; per-case grant rule |
| M-04 | 🟡 | Junaid | `createCase` hand-rolled role check, unaudited |
| M-06 | 🟡 | Junaid | docs/01 missing 37 fields |
| M-07 | 🟡 | Hassan | `check:bundle` placeholder (AC-17) |
| M-18 | 🟡 | Junaid | README fresh-clone steps / migrate as `sf_app` |
| M-05, M-08, M-09 | 🟡 | Junaid | Auth layering; unaudited CLEAN denial; author emails |

## 10. Accepted risks (need Asad's signature)

| Risk | Record | Status |
|---|---|---|
| Case RLS fail-open / opt-in (app policy is the control) | `docs/adr/ADR-005-case-rls-opt-in.md` | **Proposed**: not yet accepted |
| Audit exceptions: zod GHSA-mrhx-c7xc-m3w5; Prisma CLI `effect` GHSA-38f7-945m-qr2g, `deepmerge-ts` GHSA-ggr8-5vv4-36mx (expire 2026-12-31) | `scripts/check-audit.mjs` `ALLOW` | Pending approval, no ADR yet |
| Retention deletes append-only `StatusChange` rows as `sf_migrator` | J14 review §4 | No ADR yet |
| Malware scan is a stub (`scanStatus` CLEAN immediately) | `src/server/storage/scanner.ts` | Week-2 item; no ADR |

## 11. 5-minute architecture talk (demo outline)

1. **Diagram (1 min).** One Next.js app has two halves on one deployment: Route Handlers (`/api/*`) and Server Components. Behind them sit only Postgres and S3-compatible storage. There are three trust boundaries: browser, Next.js server, data stores (docs/03, docs/04).
2. **Data flow (1 min).** Follow DF-2/DF-3 for one case:
   - Zod strict body, `ownerId` taken from the session.
   - The national ID is encrypted with AES-256-GCM, using the case id as AAD.
   - Uploads get a magic-byte check and are stored under a random key in a private bucket.
   - Downloads use a 60-second signed URL.
3. **Policy (1 min).** `withApi()` runs one fixed pipeline: request id → body limit → rate limit → auth → Origin → Zod. Then the service calls `can()` or `loadAuthorizedCase()`: a case you can't see returns 404, an action you can't take returns 403. Show the J9 matrix: 15 actions × 6 actors, 100 % branch coverage.
4. **Audit (1 min).** State change and audit commit in one transaction. Reveal and download fail closed if the audit write fails. `sf_app` cannot UPDATE or DELETE audit rows (AC-09). Show the audit viewer filtering on `ACCESS_DENIED`.
5. **What's next (1 min).** On screen, the CI gates:
   - gitleaks with default rules over the commit range;
   - the GHSA allowlist with expiry;
   - Trivy (OS + library) and the CodeQL SARIF gate;
   - the red runs proving AC-19/AC-20.

   Then the Week-2 list: UI hardening, RLS wired through `withUserContext()`, a real malware scanner, Prisma 7 / Zod 4 upgrades, and protecting `main`.
