# CI evidence (AC-19, AC-20)

Throwaway branches used to prove CI fails closed. **Do not merge** those branches.

## AC-19 — planted secret fails gitleaks

| Field | Value |
|---|---|
| Criterion | AC-19 |
| Attack | Commit a gitleaks-detectable fake secret on a throwaway branch (not an AWS `*EXAMPLE` doc sample) |
| Expected | `secrets` job (gitleaks) fails; PR cannot merge |
| Suggested plant | A synthetic `SF_CANARY_SECRET_<random>` value with a repo `.gitleaks.toml` rule, **or** a non-allowlisted private-key / `ghp_`-shaped dummy that is not a real credential |
| Evidence required | Paste the **red** GitHub Actions run URL for the throwaway PR below |
| Red run URL | _pending — open throwaway PR after this branch is pushed; paste URL before A2 re-review_ |
| Green baseline | _paste green CI run URL for `feat/srv-j15-attack-ci` once Actions completes_ |
| Date | 2026-11-16 |
| Notes | Do **not** commit literal AWS documentation example key pairs in this file (they may be allowlisted and prove nothing). Describe the plant; keep secrets out of `main`. |

Local reproduction (do not commit):

```bash
# With gitleaks installed:
# echo 'SF_CANARY_SECRET_deadbeef' > /tmp/sf-ac19.leak
# gitleaks detect --source /tmp --no-git  → non-zero when a matching rule exists
```

## AC-20 — known-vulnerable dependency fails audit

| Field | Value |
|---|---|
| Criterion | AC-20 |
| Attack | Pin a dependency with a known high/critical CVE on a throwaway branch |
| Expected | `npm audit --audit-level=high` fails the `test` job |
| Suggested plant | Temporary pin of a package version with a published high/critical advisory (throwaway only) |
| Evidence required | Paste the **red** GitHub Actions run URL for the throwaway PR below |
| Red run URL | _pending — open throwaway PR; paste URL before A2 re-review_ |
| Date | 2026-11-16 |
| Notes | Do not merge. CI already runs `npm audit --audit-level=high` on every PR (`.github/workflows/ci.yml`). |

## J15-T7 local verification paste (2026-11-16)

```
npm run lint          → 0 errors (54 warnings)
npm run typecheck     → clean
npm test              → 19 files / 871 passed
npm run test:security → 11 files / 18 passed (incl. AC-10 expiry fetch, AC-13 API canaries, AC-14 forced DB)
node scripts/check-workflow-pins.mjs → ok: 2 workflow(s); fails on tests/fixtures/workflows (J15-T2b)
```
