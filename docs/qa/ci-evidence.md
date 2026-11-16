# CI evidence (AC-19, AC-20)

Throwaway branches used to prove CI fails closed. **Do not merge** those branches.

## AC-19 — planted secret fails gitleaks

| Field | Value |
|---|---|
| Criterion | AC-19 |
| Attack | Commit a gitleaks-detectable fake secret on a throwaway branch (not an AWS `*EXAMPLE` doc sample) |
| Expected | `secrets` job (gitleaks OSS CLI) fails; PR cannot merge |
| Plant | Synthetic `SF_CANARY_SECRET_*` value in `ac19-canary.leak` on the throwaway branch only; matched by `.gitleaks.toml` rule `sf-canary-secret` |
| Throwaway PR | https://github.com/devstitch/secureflow-reference/pull/3 (`throwaway/ac19-gitleaks`) — **DO NOT MERGE** |
| Red run URL | https://github.com/devstitch/secureflow-reference/actions/runs/43838961022 (job `secrets` fails: RuleID `sf-canary-secret`) |
| Green baseline | https://github.com/devstitch/secureflow-reference/actions/runs/43838951345 (`feat/srv-j15-attack-ci` PR #2 — secrets/test/container/analyze all pass) |
| Date | 2026-11-16 |
| Notes | Org repos require a paid `GITLEAKS_LICENSE` for `gitleaks-action`; CI runs the OSS `gitleaks` CLI scoped to the PR commit range. Do **not** commit literal AWS documentation example key pairs in this file. |

## AC-20 — known-vulnerable dependency fails audit

| Field | Value |
|---|---|
| Criterion | AC-20 |
| Attack | Pin a dependency with a known high/critical CVE on a throwaway branch |
| Expected | Dependency audit step fails the `test` job |
| Plant | `lodash@4.17.20` (high advisories) on `throwaway/ac20-npm-audit` |
| Throwaway PR | https://github.com/devstitch/secureflow-reference/pull/4 — **DO NOT MERGE** |
| Red run URL | https://github.com/devstitch/secureflow-reference/actions/runs/43838970933 (Dependency audit: `{"name":"lodash","severity":"high"}` outside allowlist) |
| Date | 2026-11-16 |
| Notes | CI uses `npm audit --omit=dev` + `scripts/check-audit.mjs` (package allowlist for known Next15/Zod3/Prisma6/sharp noise). Planted packages are not allowlisted and must fail. |

## J15-T7 local verification paste (2026-11-16)

```
npm run lint          → 0 errors (54 warnings)
npm run typecheck     → clean
npm test              → 19 files / 871 passed (local)
npm run test:security → 11 files / 18 passed
node scripts/check-workflow-pins.mjs → ok: 2 workflow(s); fails on tests/fixtures/workflows (J15-T2b)

CI green (PR #2): https://github.com/devstitch/secureflow-reference/actions/runs/43838951345
```
