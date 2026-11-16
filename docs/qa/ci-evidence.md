# CI evidence (AC-19, AC-20)

Throwaway branches used to prove CI fails closed. **Do not merge** those branches.
Round 2 (after review F-15..F-20) replaces the round 1 runs from PRs #3 and #4: the gates
changed (gitleaks default rules + commit-range scan; GHSA-ID audit allowlist), so the old
red runs no longer show the current behaviour.

## AC-19: a planted secret fails gitleaks

| Field | Value |
|---|---|
| Criterion | AC-19 |
| Attack | Commit gitleaks-detectable fake secrets on a throwaway branch: a synthetic canary **and** a real-format (fake) GitHub token |
| Expected | `secrets` job fails; PR cannot merge |
| Gate | OSS `gitleaks` 8.24.3, tarball verified against a pinned SHA-256; `.gitleaks.toml` = upstream default rules (`[extend] useDefault = true`) + `sf-canary-secret`; scans the PR commit range `base..head` |
| Plant | `ac19-canary.leak` on the throwaway branch only: `SF_CANARY_SECRET_<random hex>` + `ghp_<36 random chars>` (synthetic, not a real credential) |
| Throwaway PR | https://github.com/devstitch/secureflow-reference/pull/5 (`throwaway/ac19-gitleaks-r2`), **DO NOT MERGE** |
| Red run URL | https://github.com/devstitch/secureflow-reference/actions/runs/43848288013 (job `secrets`: checksum OK, range `da55097..4246dc0`, `leaks found: 2`, RuleIDs `github-pat` and `sf-canary-secret`) |
| Green baseline | https://github.com/devstitch/secureflow-reference/actions/runs/43848127469 (PR #2 at `64c362b`: secrets/test/container pass) |
| Date | 2026-11-16 |
| Notes | `github-pat` is matched by the default ruleset, proving `useDefault` is active (round 1 matched only the canary). `.gitleaksignore` holds one exact fingerprint: the synthetic canary that commit `3e375a0` wrote into this file (removed in `4e182d1`). Do **not** paste canary values or literal AWS documentation key pairs here. |

## AC-20: a known-vulnerable dependency fails audit

| Field | Value |
|---|---|
| Criterion | AC-20 |
| Attack | Pin a dependency with a known high/critical advisory on a throwaway branch |
| Expected | `Dependency audit` step fails the `test` job |
| Gate | `npm audit --omit=dev` + `scripts/check-audit.mjs`: every high/critical advisory fails unless its **GHSA ID** is allowlisted with a reason and an unexpired date |
| Plant | `lodash@4.17.20` on `throwaway/ac20-npm-audit-r2` |
| Throwaway PR | https://github.com/devstitch/secureflow-reference/pull/6, **DO NOT MERGE** |
| Red run URL | https://github.com/devstitch/secureflow-reference/actions/runs/43848296522 (`GHSA-35jh-r3h4-6jhm` and `GHSA-r5fr-rjxr-66jc` for lodash: "not allowlisted") |
| Date | 2026-11-16 |
| Notes | Current allowlist (expires 2026-12-31): `GHSA-mrhx-c7xc-m3w5` (zod, needs Zod 4), `GHSA-ggr8-5vv4-36mx` / `GHSA-38f7-945m-qr2g` (deepmerge-ts / effect via Prisma CLI, need Prisma 7). |

## Other J15 gates (green run on PR #2, `64c362b`)

| Gate | Evidence |
|---|---|
| Trivy (OS + library, CRITICAL) | https://github.com/devstitch/secureflow-reference/actions/runs/43848127469 (`container` job scans `debian` and `node-pkg`; passes) |
| J2-T4 in container job | Same run: `J2-T4 docker inspect Config.User=nextjs`, `J2-T4 passed against secureflow:ci` |
| CodeQL SARIF gate | https://github.com/devstitch/secureflow-reference/actions/runs/43848127384 (SARIF artifact uploaded; `ok: 0 CodeQL result(s), none with security-severity >= 7`) |

## J15 local verification (2026-11-16, `64c362b`)

```
npm run lint          → 0 errors (60 warnings; +6 security/detect-non-literal-fs-filename in CI scripts/tests)
npm run typecheck     → clean
npm test              → 19 files / 877 passed, 1 skipped (J2-T4: runs in the container job)
npm run test:security → 11 files / 18 passed
npm run build         → ok (next 15.5.29)
node scripts/check-workflow-pins.mjs → ok: 2 workflow(s); fails on tests/fixtures/workflows (J15-T2b)
```
