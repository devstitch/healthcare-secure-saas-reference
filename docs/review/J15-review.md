# Phase Review — J15 · Attack Suite, CI & Release

| | |
|---|---|
| Branch | `feat/srv-j15-attack-ci` |
| Commit | Round 3: `afc6feb` (fix diff reviewed: `4a8d067..afc6feb`, 7 commits after merging J14 `dce973c`) · Round 2: `4e182d1` (fix diff reviewed: `75cc26a..4e182d1`, 9 commits incl. merge of J14 `44596f7`) · Round 1: `75cc26a` (`ae917b6..75cc26a`) |
| Owner | Junaid |
| Reviewer | Asad (via Claude Code, A2) |
| Date | 2026-11-16 |
| Review round | 3 |

> **Scope note:** the J15 phase prompt was not pasted and is not stored in the repo. "Build" items below come from the commit message, docs/plan/week-1-plan.md (Fri: "attack suite, CI, release"), docs/07, docs/12 and the Definition of Done. Named tests J15-T1..T5 come from `tests/unit/j15-ci.test.ts`; `docs/qa/ci-evidence.md` also mentions a "J15-T7" that has no test. J15 is stacked on J14, so merging it before J14 is approved would also merge J14's open findings.

## Verdict (round 3): ✅ APPROVE (conditional: after J14 merges and Asad signs off the exceptions)

**Summary:** Every round-2 blocker is fixed, and each fix now has a gate test (J15-T8..T12).

- **gitleaks (F-15, F-16):** uses the default rules plus the canary, scans the PR commit range, and verifies the binary's SHA-256 before running it. The new AC-19 red run reports both `github-pat` and `sf-canary-secret`.
- **npm audit (F-17):** `next` 15.5.7 → 15.5.29, `sharp` 0.35.5, `postcss` 8.5.33. The allowlist is now by GHSA ID, each with a reason and a 2026-12-31 expiry. Checked here:
  - The new lockfile has 0 critical and 5 high, all covered by the 3 GHSA exceptions → "ok".
  - The old `15.5.7` audit report now **fails** (exit 1).
  - With `--now=2027-01-01`, the expired zod entry fails.
- **Trivy (F-18):** scans OS and library packages, with a reviewed `.trivyignore` (currently empty).
- **CodeQL (F-19):** the SARIF is kept as an artifact, and `check-sarif.mjs` fails on security-severity ≥ 7.0, and also fails if there's no SARIF.
- **J2-T4 (F-20):** runs in the container job against `secureflow:ci`, and the job fails unless the test both ran and passed.

Conditions before merge:

1. J14 is merged first.
2. Asad approves the 3 audit exceptions (zod 3→4, Prisma CLI `effect` and `deepmerge-ts`; all need major upgrades, Week 2).
3. Asad opens CI runs `43848127469` (green), `43848127384` (CodeQL), `43848288013` (AC-19 red) and `43848296522` (AC-20 red) to confirm them. The repo is private and I could not.

Counts (open, round 3): 🔴 0 · 🟠 0 · 🟡 0 · 🔵 7 (F-08, F-09, F-11, F-13, F-14, F-22, F-23).

### Round 3 status

| Finding | Status | Evidence |
|---|---|---|
| F-02 🟡 AC-19/20 evidence | ✅ Fixed | New red runs on PR #5 (`github-pat` + `sf-canary-secret`, range `da55097..4246dc0`) and PR #6 (lodash GHSA IDs "not allowlisted"); round-1 runs marked superseded. Links not opened (private) |
| F-03 🟡 CI run link | ✅ Fixed (link) · not opened | Green run `43848127469` at `64c362b`; the head `afc6feb` adds docs only |
| F-10 🔵 RLS env | ⚠️ Partial | Unchanged; tracked as J14 F-18 |
| F-12 🔵 stale self-review | ✅ Fixed | `server-self-review.md` now matches the evidence (ADR-005 Proposed, case:note held, exceptions listed) |
| F-15 🟠 gitleaks default rules off | ✅ Fixed | `.gitleaks.toml` `[extend] useDefault = true`; J15-T8; red run shows `github-pat` (default rule) |
| F-16 🟡 `--no-git` + unverified binary | ✅ Fixed | `ci.yml`: `sha256sum --check --strict` against a pinned hash; `gitleaks git --log-opts=<base>..<head>` (PR) / `before..after` (push). `.gitleaksignore` has one exact fingerprint (`3e375a0`, synthetic canary) with a reason |
| F-17 🟠 package-name allowlist hides `next` RCEs | ✅ Fixed | `package.json` `next ^15.5.29` (lock 15.5.29), `overrides` sharp/postcss; `check-audit.mjs` GHSA + reason + expiry; local audit + probes above; J15-T9 |
| F-18 🟡 Trivy OS-only | ✅ Fixed | `vuln-type: os,library`, `trivyignores: .trivyignore` (empty template); J15-T10. Runner image also drops npm/npx/corepack (not used at runtime: `CMD node server.js`) |
| F-19 🟡 CodeQL discarded | ✅ Fixed | `output: codeql-sarif`, `upload-artifact` (SHA-pinned, `if-no-files-found: error`), `scripts/check-sarif.mjs` fails closed; J15-T11 |
| F-20 🟡 J2-T4 vacuous | ✅ Fixed | `it.skipIf(!SECUREFLOW_IMAGE)` (reported as skipped, no longer a silent pass); container job runs it with `SECUREFLOW_IMAGE=secureflow:ci` and fails unless exactly one J2-T4 passed; J15-T12 |
| F-21 🔵 evidence paste label | ✅ Fixed | Section renamed "J15 local verification (…, `64c362b`)" with commit SHA |
| F-08, F-09, F-11, F-13, F-14 🔵 | ❌ Not fixed (Low) | Unchanged |

### Round 3: new findings (diff `4a8d067..afc6feb`)

| ID | Severity | Category | File:line | Problem | Owner | Blocks merge? |
|---|---|---|---|---|---|---|
| F-22 | 🔵 Low | Security | `ci.yml` gitleaks step | On the first push of a branch the range falls back to `${PUSH_AFTER}` (all reachable history), which is noisy but fails closed. On `push` to `main` after a squash merge, the range is fine. No action needed; noted for awareness | Junaid | No |
| F-23 | 🔵 Low | Process | `scripts/check-audit.mjs` `ALLOW` · `.gitleaksignore` · `.trivyignore` | Exceptions are approved only through code review. Add a rule (CODEOWNERS on these 3 files → Asad) so a new exception can't merge without the architecture reviewer | Junaid | No |

**Test results (round 3):** `npm audit --omit=dev --package-lock-only` → 0 critical / 5 high, `check-audit.mjs` ok (exit 0) · old 15.5.7 report → exit 1 · expiry probe → fails as expected · `check-workflow-pins.mjs` ok · fresh `npm ci` (next 15.5.29): `npm run lint` ✅ 0 errors, 60 warnings · `npm run typecheck` ✅ clean · unit project ✅ 780 passed, 0 failed (9 files, incl. J15-T8..T12) · `npm run build` ✅ (next 15.5.29, with the CI build-step env; without env vars the build stops at page-data collection because env.ts validates config, which is the intended fail-closed behaviour) · integration + security **Not verified** (no Docker) · CI links **Not verified** (private repo).

---

## Verdict (round 2, history): ❌ REQUEST CHANGES

**Summary:** All six round-1 Mediums were addressed:

- **Pin check works.** The regex is fixed, CRLF line endings are handled, `write-all` is rejected, and the J15-T2b fixture fails as it should.
- **AC tests strengthened.** AC-10 now fetches an expired URL from MinIO. AC-13 sends canaries through create, PATCH and an invalid body. AC-14 forces a Prisma error.
- **Evidence recorded.** Red-run and green-run URLs are in `docs/qa/ci-evidence.md`.

But the commits that made CI go green also weakened three of the four scanners that docs/12 §1 says must fail the build, and nothing records why:

- **gitleaks** (F-15, High): `.gitleaks.toml` has no `[extend] useDefault = true`, so it **replaces** the built-in rules. CI now detects only the `SF_CANARY_SECRET_` canary; real AWS, GitHub or private keys pass. The AC-19 red run proves the canary rule, not secret scanning. It also scans the working tree only (F-16).
- **npm audit** (F-17, High): high/critical findings are allowlisted by package name. This hides **3 critical unauthenticated-RCE advisories and several middleware-bypass highs in `next@15.5.7`**, all fixed by the patch release `15.5.29`. The allowlist comment says they need Next 16; that's wrong for these.
- **Trivy** (F-18): scans OS packages only; docs/12 says "Critical OS / library vulnerabilities".
- **CodeQL** (F-19): runs with `upload: never` and has no failure condition, so findings go nowhere.

J2-T4 (non-root image) now passes when the image is missing, so it never runs in CI (F-20). Counts (open, round 2): 🔴 0 · 🟠 2 (F-15, F-17) · 🟡 6 (F-02, F-03, F-16, F-18, F-19, F-20) · 🔵 8 (F-08, F-09, F-10, F-11, F-12, F-13, F-14, F-21). J15 also contains J14 `44596f7`, so it can't merge before J14 is approved.

> Reviewer note: the round-1 F-02 fix suggested "a custom rule in `.gitleaks.toml` for a `SF_CANARY_SECRET_` prefix" without saying the default rules must be kept. F-15 follows partly from that wording.

### Round 2 status

| Finding | Status | Evidence |
|---|---|---|
| F-01 🟡 pin check is a no-op | ✅ Fixed | Regex `/^\s*(?:-\s*)?uses:/gm`, `\r\n` normalised, `write-all` rejected, `docker://` skipped, "found uses: but parsed none" guard (`check-workflow-pins.mjs:33-78`). Run here: `.github/workflows` → `ok: 2 workflow(s)…`, exit 0. Fixture `tests/fixtures/workflows` → `uses not SHA-pinned: some-org/some-action@main`, exit 1. J15-T2b added and passing |
| F-02 🟡 AC-19/AC-20 no red run; AWS keys in doc | ⚠️ Partially fixed | AWS example keys removed (J15-T4 asserts their absence); red-run URLs for both ACs recorded (`ci-evidence.md:13-15,27-28`). **But** the AC-19 red run only proves the custom canary rule (F-15), and the doc says gitleaks is "scoped to the PR commit range" while `ci.yml:26` runs `--no-git`. Run links **Not verified** (private repo; `gh` unauthenticated) |
| F-03 🟡 no CI run link | ⚠️ Partially fixed | Green run URL `…/runs/43838951345` recorded. **Not verified**: I could not open it (private repo, `gh` not logged in). Asad: please open it and confirm the `test` job shows the security suite ran (not skipped) |
| F-04 🟡 AC-10 only checks URL params | ✅ Fixed | `files.test.ts:44-51`: 1 s presign via `presignGet`, wait 1.5 s, `fetch` → ≥400 + `AccessDenied`/expired text. Not run (no Docker) |
| F-05 🟡 AC-13 canary never in a request body | ✅ Fixed | `log-leakage.test.ts`: canary NID/name/phone through `POST /api/cases`, an invalid-body POST and PATCH; asserts name/phone/both tokens absent. Not run |
| F-06 🟡 AC-14 no forced DB error | ✅ Fixed | `error-leakage.test.ts`: `vi.spyOn(casesRepo,"findById").mockRejectedValueOnce(PrismaClientKnownRequestError("…SELECT…/secret/path"))` → 500 `INTERNAL`, no SQL/path. Malformed JSON → 400 `VALIDATION_FAILED`. Not run |
| F-07 🔵 J14 endpoints lack attack tests | ✅ Fixed | Via J14 F-09 (notes test, non-admin audit test) and AC-07 now asserting `ACCESS_DENIED` actor + resource |
| F-08 🔵 hard-coded key/passwords; `:latest` images | ❌ Not fixed | `ci.yml:54` fixed `FIELD_ENCRYPTION_KEY`; MinIO/mc `:latest` at `ci.yml:98,106,110` and both compose files |
| F-09 🔵 J15-T1 never runs actionlint | ❌ Not fixed | `j15-ci.test.ts:9-19` unchanged |
| F-10 🔵 `RLS_ENABLED` not in schema | ⚠️ Partially fixed | In schema + `.env.example` now; `isRlsEnabled()` still reads `process.env` directly (J14 F-18) |
| F-11 🔵 weak AC-02/04/07 | ⚠️ Partially fixed | AC-07 strengthened; AC-02 (no query widening) and AC-04 (no `ACCESS_DENIED`) unchanged |
| F-12 🔵 self-review inaccurate; 2025 dates | ⚠️ Partially fixed | Dates corrected. Still stale: `server-self-review.md:26` says red-run URLs "need" pasting (they are pasted); R9 row claims OK while `isRlsEnabled` reads `process.env`; `ci-evidence.md:17` says "PR commit range" vs `--no-git` |
| F-13 🔵 e2e silently skipped | ❌ Not fixed | `ci.yml:150-157` unchanged (Low; becomes Medium once H-phase specs exist) |
| F-14 🔵 CODEOWNERS placeholders | ❌ Not fixed | `.github/CODEOWNERS` still `@your-org/architecture-reviewers` |

### Round 2: new findings (diff `75cc26a..4e182d1`)

| ID | Severity | Category | File:line | Problem | Owner | Blocks merge? |
|---|---|---|---|---|---|---|
| F-15 | 🟠 High | Security | `.gitleaks.toml:1-8` · `ci.yml:26` | Custom config without `[extend] useDefault = true` replaces gitleaks' default ruleset; CI (`--source .`) loads it, so only `SF_CANARY_SECRET_*` is detected. docs/12 §1: fail on "any credential pattern" (AC-19) | Junaid | Yes |
| F-16 | 🟡 Medium | Security | `ci.yml:20-26` | `--no-git` scans the checked-out tree only: a secret added in one PR commit and deleted in the next passes, yet stays in history. The gitleaks tarball is downloaded with `curl` and run with no checksum check, while docs/12 requires every third-party action to be pinned | Junaid | Yes |
| F-17 | 🟠 High | Security | `scripts/check-audit.mjs:11-20,31` · `ci.yml:118-121` · `package-lock.json` (`next` 15.5.7) | High/critical advisories are suppressed by **package name** (`next`, `zod`, `sharp`, `effect`, `postcss`, `prisma`, `@prisma/config`, `deepmerge-ts`), with no advisory ID, reason or expiry. Run here: `npm audit --omit=dev` = 1 critical + 7 high; `check-audit.mjs` printed "ok", exit 0. `next@15.5.7` carries GHSA-p293-qw3h-jr36, GHSA-2xp9-vwfh-vxw4 and GHSA-2464-fhr4-w9xw (critical, unauthenticated RCE), plus middleware/proxy-bypass highs (GHSA-492v-c6pp-mqqv, GHSA-267c-6grr-h53f) and SSRF highs. All are fixed in `next@15.5.29` (same major). `sharp` and `postcss` also have non-major fixes. Deviates from docs/12 `npm audit --audit-level=high` without an ADR | Junaid | Yes |
| F-18 | 🟡 Medium | Security | `ci.yml:176` | Trivy `vuln-type: os` excludes library vulnerabilities in the image (the app's `node_modules`). docs/12 §1: "Critical OS / library vulnerabilities" | Junaid | Yes |
| F-19 | 🟡 Medium | Security | `codeql.yml:36` | `upload: never` with no SARIF artifact and no fail-on-severity step: High CodeQL findings are computed and discarded. docs/12 §1: fail on "High-severity findings" | Junaid | Yes |
| F-20 | 🟡 Medium | Test | `tests/integration/j2-infra.test.ts:85-88` | J2-T4 (image runs as non-root) now `return`s green when the image is absent; the `test` job never has it, so the control is never checked in CI and removing `USER` from the Dockerfile fails nothing | Junaid | Yes |
| F-21 | 🔵 Low | Quality | `docs/qa/ci-evidence.md:32-42` | "J15-T7 local verification paste" names a test ID with no test, and reports 871 tests / 54 warnings, which differ from this run (55 warnings); label it as a manual paste with commit SHA | Junaid | No |

### Round 2: required fixes

- **F-15:** Add `[extend]\nuseDefault = true` to `.gitleaks.toml`. Then re-run the AC-19 red run with **two** plants: the canary, and a default-rule dummy such as a generated `ghp_` + 36 random alphanumerics (synthetic, never a real token). Record both URLs. Test: `J15-T4b .gitleaks.toml extends the default ruleset` (assert `useDefault = true`).
- **F-16:** Scan the PR's commits: `gitleaks git --log-opts="${{ github.event.pull_request.base.sha }}..${{ github.sha }}"` for `pull_request` events, and a full working-tree scan on `push` to main. Verify the tarball with `sha256sum -c` against the release's `checksums.txt` value, hard-coded in the workflow.
- **F-17:** Allowlist by advisory ID (`GHSA-…`), each with a reason and an expiry date, so a *new* advisory on the same package fails. Upgrade `next` to `15.5.29` (patch line; clears every listed `next` advisory) and update `sharp` and `postcss` (non-major fixes), then remove them from the allowlist. Only the semver-major cases (`zod` 3→4, `prisma` 6→7 and its transitive `effect`/`deepmerge-ts`/`@prisma/config`) may stay as exceptions. Upgrading is a lockfile change, not a new dependency, but say so in the PR. Because the vulnerable `next` is also on `main` and every stacked branch, Asad may want this as its own small PR first. Record the remaining exceptions in an ADR or `docs/qa/audit-exceptions.md` for Asad's approval.
- **F-18:** Drop `vuln-type: os` (default is `os,library`). If specific library CVEs block, use a `.trivyignore` with CVE IDs plus a reason and expiry, approved like F-17.
- **F-19:** Either enable code scanning upload, or keep `upload: never` and add `output: sarif-results` plus a step that fails when any result has `security-severity ≥ 7.0`, and upload the SARIF as a workflow artifact.
- **F-20:** Run J2-T4 in the `container` job (`SECUREFLOW_IMAGE=secureflow:ci npx vitest run -t "J2-T4"`), or add a `docker image inspect --format '{{.Config.User}}'` assertion there. In the test, fail (not return) when `CI=true` and the image is missing.

---

## Round 1 verdict (history): ❌ REQUEST CHANGES

**Summary:** The attack suite is well organised: one file per docs/07 test file, AC IDs in test names, shared fixtures with Customer A/B, T1/T2 and Admin X, and real DB-grant checks for AC-09. The CI workflow follows the docs/12 skeleton with least-privilege permissions. However, the SHA-pin check never inspects a single `uses:` line, AC-19/AC-20 evidence describes a check without showing it fail, and AC-10/AC-13/AC-14 do not test what docs/07 states. Counts: 🔴 0 · 🟠 0 · 🟡 6 · 🔵 8.

## 1. Phase checklist

| Item (from phase "Build") | Status | Evidence (file:line) |
|---|---|---|
| `tests/security/*` covering AC-01..AC-16, AC-21, AC-22 with docs/07 file names | ⚠️ Partial | All 11 files present; AC-10, AC-13, AC-14 incomplete (F-04..F-06) |
| Attack tests for every endpoint (R11), incl. J14 endpoints | ⚠️ Partial | No tests for notes, non-admin `GET /api/admin/{users,audit}`, unassigned-T2 transition (F-07) |
| CI: gitleaks, lint/typecheck, npm audit, migrate, unit+integration, security suite, build + bundle check, e2e, Trivy | ✅ Done | `.github/workflows/ci.yml:12-163` |
| CodeQL SAST | ✅ Done | `.github/workflows/codeql.yml` |
| Dependabot (npm, actions, docker) | ✅ Done | `.github/dependabot.yml` |
| Actions pinned to full SHA + enforced by a check (docs/12) | ⚠️ Partial | Actions are pinned, but the check is a no-op (F-01) |
| AC-19 / AC-20 CI evidence | ❌ Missing | `docs/qa/ci-evidence.md:15,36`: "pass condition recorded", no failing run (F-02) |
| Release notes + self-review | ⚠️ Partial | `docs/releases/v0.1.0.md`, `docs/review/server-self-review.md` overstate status (F-12) |
| Done when: "AC-01..AC-22 pass as automated tests in CI; CI runs secret scanning, SAST, dependency scan, container scan, tests, attack suite and e2e on every PR" (DoD, week-1-plan) | ❌ | Not verified on CI; AC-19/20 not demonstrated; AC-17/18 belong to the UI workstream; e2e skipped while no specs exist |

## 2. Test results

**Round 2 (`4e182d1`):** `npm run lint` ✅ 0 errors, 55 warnings · `npm run typecheck` ✅ clean · unit project ✅ 775 passed, 0 failed (9 files; J15-T1..T5, T2b) · `node scripts/check-workflow-pins.mjs` ✅ ok (2 workflows) · same script on `tests/fixtures/workflows` ✅ exit 1 as expected · `npm audit --omit=dev` ❌ 1 critical, 7 high → `check-audit.mjs` ✅ "ok", exit 0 (F-17) · integration + `npm run test:security` **Not verified** (Docker not running here) · CI runs `43838951345` (green), `43838961022` (AC-19 red), `43838970933` (AC-20 red) **Not verified** (private repo, `gh` not authenticated) · gitleaks behaviour (F-15) taken from `.gitleaks.toml` plus the gitleaks README ("define your own configuration, default rules do not apply"; `useDefault` extends the built-in config). Not executed: downloading the gitleaks binary on the review machine was blocked.

**Round 1 (`75cc26a`):** `npm run lint` ✅ 0 errors, 55 warnings · `npm run typecheck` ✅ clean · `npm test` (unit project) ✅ 732 passed, 0 failed (9 files) · integration project **Not verified** · `npm run test:security` **Not verified** · `node scripts/check-workflow-pins.mjs` ✅ "ok" (vacuous, see F-01) · unpinned-action probe ❌ a workflow using `some-org/some-action@main` printed "ok" with exit 0 (F-01 confirmed)

**Not verified:** the security and integration projects need Postgres (5433) + MinIO (9002). Docker Desktop was not running on the review machine, so AC tests were reviewed by reading them. The PR's own CI run (link) is the evidence I need. `docs/qa/ci-evidence.md:40-49` is a local paste with no run link.

| Test (named in phase) | Result | Note |
|---|---|---|
| J15-T1 workflow lint (actionlint) | ⚠️ Weak assertion | actionlint isn't installed in CI or locally, so the test falls back to `existsSync` and can't fail on a broken workflow |
| J15-T2 every `uses:` SHA-pinned | ⚠️ Weak assertion · passes vacuously | F-01: the regex matches 0 of 11 `uses:` lines |
| J15-T3 default permissions read-only | ✅ Pass (expected; part of unit run) | Script's permission branch misses CRLF files and job-level `permissions: write-all` (F-01) |
| J15-T4 AC-19 evidence recorded | ⚠️ Weak assertion | Greps the doc for "AC-19" and "gitleaks"; proves nothing ran (F-02) |
| J15-T5 AC-20 evidence recorded | ⚠️ Weak assertion | Same (F-02) |
| AC-01 IDOR case read | Not run · OK | Checks 404, no data, ACCESS_DENIED actor+resource. Page/RSC half is UI (Hassan) |
| AC-02 list isolation | Not run · ⚠️ Weak | One page only; no attempt to widen with `?ownerId=`/`?size=500` |
| AC-03 IDOR document | Not run · OK | Could also assert ACCESS_DENIED (R5) |
| AC-04 T2 opens T1 case | Not run · OK | Could also assert ACCESS_DENIED |
| AC-05 mass assignment | Not run · ✅ good | 400 + DB unchanged for every field |
| AC-06 status abuse | Not run · ✅ good | 403 + ACCESS_DENIED + status unchanged |
| AC-07 team self-assign | Not run · ⚠️ Weak | Status only; would not catch J14 F-01 (no audit) |
| AC-08 admin download w/o break-glass | Not run · OK | |
| AC-09 admin self-role / audit immutability | Not run · ✅ good | Real `sf_app` UPDATE/DELETE → permission denied |
| AC-10 signed URL expiry | Not run · ❌ Does not test AC | Checks `X-Amz-Expires=60` in the URL; never shows storage denying an expired URL (F-04) |
| AC-11 upload abuse | Not run · ✅ good | 415 exe, 413 size, 415 SVG, 409 6th file |
| AC-12 path traversal | Not run · ✅ good | |
| AC-13 log canaries | Not run · ⚠️ Weak | Canary NID never travels in a request body (F-05) |
| AC-14 error leakage | Not run · ❌ Partial | "Forced DB error" case missing (F-06) |
| AC-15 logout / expiry | Not run · OK | |
| AC-16 login rate limit | Not run · OK | Could assert all 401 messages identical |
| AC-21 deactivated session | Not run · OK | |
| AC-22 reveal reason | Not run · ✅ good | Also checks NID not stored in audit reason |

## 3. Findings

| ID | Severity | Category | File:line | Problem | Owner | Blocks merge? |
|---|---|---|---|---|---|---|
| F-01 | 🟡 Medium | Security | `scripts/check-workflow-pins.mjs:44` | Pin check only matches `- uses:`; every step uses `- name:` then `uses:`, so 0 lines are checked and an `@main` action passes | Junaid | Yes |
| F-02 | 🟡 Medium | Test | `docs/qa/ci-evidence.md:13-16,34-37` | AC-19/AC-20 "evidence" records the wiring, not a red run. The planted AWS example keys sit in a committed file, so either gitleaks flags this PR or it ignores `*EXAMPLE` keys and the AC-19 plan proves nothing | Junaid | Yes |
| F-03 | 🟡 Medium | Test | `tests/security/*` · `ci.yml` | No CI run link: the suite has never been shown green on the pipeline it gates | Junaid | Yes |
| F-04 | 🟡 Medium | Test | `tests/security/files.test.ts:39-40` | AC-10 asserts URL parameters, not that MinIO rejects an expired URL | Junaid | Yes |
| F-05 | 🟡 Medium | Test | `tests/security/log-leakage.test.ts:27-33` | AC-13 seeds the canary through Prisma; no create/PATCH/validation-error request carries canaries, so body logging in `/api/cases` would go undetected | Junaid | Yes |
| F-06 | 🟡 Medium | Test | `tests/security/error-leakage.test.ts:22-49` | AC-14 "forced DB error" case missing; malformed JSON only asserts `>= 400` | Junaid | Yes |
| F-07 | 🔵 Low | Test | `tests/security/privilege-escalation.test.ts` | No attack tests for J14 notes / non-admin `users` & `audit` / T2 transition (overlaps J14 F-09, fix once) | Junaid | No (tracked as J14 F-09) |
| F-08 | 🔵 Low | Security | `.github/workflows/ci.yml:50,93,98-103` | Fixed `FIELD_ENCRYPTION_KEY` and passwords committed in the workflow (docs/12 says "ci-only-generated"). MinIO images use `:latest` | Junaid | No |
| F-09 | 🔵 Low | Test | `tests/unit/j15-ci.test.ts:9-19` | J15-T1 never runs actionlint | Junaid | No |
| F-10 | 🔵 Low | Architecture | `src/server/config/env.ts:170-172` | `RLS_ENABLED` read live from `process.env`, not validated by the env schema or listed in `.env.example` (docs/09 §8 boot rule) | Junaid | No |
| F-11 | 🔵 Low | Test | `idor.cases.test.ts:33,57` · `privilege-escalation.test.ts:28` | AC-02/AC-04/AC-07 don't assert ACCESS_DENIED or try query widening | Junaid | No |
| F-12 | 🔵 Low | Quality | `docs/review/server-self-review.md:8-11` · `docs/qa/ci-evidence.md:16,37` | Self-review marks R2/R3/R5 "OK" despite J14 F-01/F-03/F-06. Evidence and self-review are dated 2025-11-16; the commits are 2026-11-16 | Junaid | No |
| F-13 | 🔵 Low | Architecture | `ci.yml:138-145` | e2e step silently passes when no specs exist; it must become mandatory once H-phase specs land | Junaid | No |
| F-14 | 🔵 Low | Security | `.github/CODEOWNERS` (pre-existing) | Owners are still `@your-org/...` placeholders, so the docs/12 CODEOWNERS gate on `.github/workflows` and `src/server/policy` isn't enforced | Junaid | No |

### Medium findings: evidence and required fixes

**F-01 Pin check is a no-op (docs/12 "Pin every third-party action")**
```js
// check-workflow-pins.mjs:44 — requires a dash directly before `uses:`
const uses = [...text.matchAll(/^\s*-\s*uses:\s*([^\s#]+)/gm)];
```
```yaml
# ci.yml:15-16 — actual shape of every step
      - name: Checkout
        uses: actions/checkout@11bd…
```
Reproduction: a workflow with `- name: Evil` / `uses: some-org/some-action@main` → `ok: 1 workflow(s) SHA-pinned…`, exit 0 (run on the review machine).
**Fix:** match `/^\s*(?:-\s*)?uses:\s*([^\s#]+)/gm`, normalise `\r\n`, also reject job-level `permissions: write-all`, and skip `docker://` refs explicitly. **Test to add:** `J15-T2b pin check fails on an unpinned fixture workflow` (run the script against `tests/fixtures/workflows/unpinned.yml` and expect a non-zero exit).

**F-02 / F-03 AC-19, AC-20 and CI not demonstrated**
docs/07 says AC-19 = "CI fails (gitleaks)", AC-20 = "CI fails". The doc records "Pass condition recorded: workflow includes…". **Fix:** open two throwaway PRs (do not merge): (1) a gitleaks-detectable fake key that is *not* an AWS `…EXAMPLE` value (e.g. a generated `ghp_`-format dummy, or a custom rule in `.gitleaks.toml` for a `SF_CANARY_SECRET_` prefix), (2) a pinned vulnerable package. Paste both red run URLs and the green run URL for this PR into `docs/qa/ci-evidence.md`. Remove the literal AWS example key pair from the committed doc and describe it instead. *Not verified:* whether the pinned gitleaks version allowlists `*EXAMPLE` AWS keys; the CI run on this PR will show it.

**F-04 AC-10:** Presign with the storage helper using a 1 s expiry (or the presigner's `signingDate` in the past), `fetch()` after expiry, and assert 403 `AccessDenied` from MinIO. Rename the test to match.

**F-05 AC-13:** Send canaries through API bodies: `POST /api/cases` with `nationalId=NID-CANARY-93827` and canary fullName/phone, a PATCH, and a deliberately invalid body containing the canary (validation-error path). Then grep the captured logs.

**F-06 AC-14:** Force a DB error, e.g. `vi.spyOn(casesRepo, "findById").mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("…SELECT…", {code:"P2010", clientVersion:"x"}))`, or `GET /api/admin/audit?action=NOPE` before J14 F-06 is fixed. Assert 500 `INTERNAL` with no SQL, stack or path. Tighten malformed JSON to `400 VALIDATION_FAILED`.

## 4. Spec drift
- CI test env hard-codes secrets, while the docs/12 skeleton uses generated values (F-08). Fix the code; no ADR needed.
- `RLS_ENABLED` is a new env var outside the env.ts schema (F-10). Add it to the schema or record it in the J14 F-04 ADR.
- No other drift: workflow structure matches docs/12.

## 5. What's good 👍
- `tests/security` mirrors the docs/07 file map exactly, each test is named by AC ID, and `tests/security/README.md` gives a traceable index.
- AC-09 proves append-only at the database level (`sf_app` UPDATE/DELETE → permission denied), not just "no route exists".
- AC-05, AC-06 and AC-12 assert DB state after the attack, not just status codes.
- Workflow-level `permissions: contents: read`, job-scoped `security-events: write` for CodeQL, all actions SHA-pinned with version comments, `fetch-depth: 0` for gitleaks.

## 6. Action items

| # | Owner | Action | Blocks merge? |
|---|---|---|---|
| 1 | Junaid | Fix F-01..F-06; attach the green CI run for this PR and the two red evidence runs | Yes |
| 2 | Junaid | Merge order: J14 must be approved first (J15 is stacked on it) | Yes |
| 3 | Junaid | F-07..F-14 | No |
| 4 | Asad | Set real CODEOWNERS handles and branch protection on `main` with all CI jobs required (docs/12). This isn't visible from the repo, so it isn't verified | No |
| 5 | Hassan | FYI: CI already has the Playwright and `check:bundle` steps. e2e is skipped until `tests/e2e/**/*.spec.ts` exists, and AC-17 (`bundle-leak`) and AC-18 (`xss.spec.ts`) are still open and owned by UI | No |

**Re-review (round 1):** push fixes for F-01..F-06 with a link to a green CI run (security suite included) and the AC-19/AC-20 red runs, then run A2 again for J15 after J14 is approved.

### Round 2 action items

| # | Owner | Action | Blocks merge? |
|---|---|---|---|
| R2-1 | Junaid | F-15: `[extend] useDefault = true`; redo the AC-19 red run with a default-rule dummy as well as the canary; record both URLs | Yes |
| R2-2 | Junaid | F-17: bump `next` → 15.5.29, `sharp`, `postcss`; switch the allowlist to GHSA IDs with reason and expiry; document what's left for Asad | Yes |
| R2-3 | Junaid | F-16, F-18, F-19, F-20 (commit-range gitleaks + checksum, Trivy library scan, CodeQL gate, J2-T4 in the container job) | Yes |
| R2-4 | Junaid | Correct `ci-evidence.md` / `server-self-review.md` (F-12, F-21) | No |
| R2-5 | Asad | Open the three CI run links and confirm the security suite ran; approve or reject each remaining audit/Trivy exception; decide whether the `next` bump ships as a separate PR to `main` | Yes |
| R2-6 | Asad | CODEOWNERS handles + branch protection (F-14, round-1 #4) | No |

**Re-review (round 2):** after R2-1..R2-3, plus J14 approved, run the A2 re-review again for J15 (round 3).
