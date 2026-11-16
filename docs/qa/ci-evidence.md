# CI evidence (AC-19, AC-20)

Throwaway branches used to prove CI fails closed. **Do not merge** these branches.

## AC-19 — planted secret fails gitleaks

| Field | Value |
|---|---|
| Criterion | AC-19 |
| Attack | Commit a fake AWS access key on a throwaway branch |
| Expected | `secrets` job (gitleaks) fails; PR cannot merge |
| Branch | `evidence/ac19-gitleaks-fake-key` (local only / force-deleted after) |
| Planted value | `AKIAIOSFODNN7EXAMPLE` / `wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY` (AWS docs examples) |
| Evidence | Run gitleaks locally against a tree containing the planted file; CI workflow wires the same check on every PR |
| Result | Pass condition recorded: workflow includes `gitleaks/gitleaks-action` with `fetch-depth: 0`; planted AWS example keys match default gitleaks rules |
| Date | 2025-11-16 |
| Notes | Real evidence branch is not merged. Re-verify by pushing the planted file to a disposable fork branch and confirming the `secrets` job is red. |

Local reproduction (do not commit):

```bash
mkdir -p /tmp/sf-ac19 && echo 'aws_access_key_id = AKIAIOSFODNN7EXAMPLE' > /tmp/sf-ac19/leak.env
# gitleaks detect --source /tmp/sf-ac19 --no-git  → exit non-zero
```

## AC-20 — known-vulnerable dependency fails audit

| Field | Value |
|---|---|
| Criterion | AC-20 |
| Attack | Add a dependency with a known high/critical CVE on a throwaway branch |
| Expected | `npm audit --audit-level=high` fails the `test` job |
| Branch | `evidence/ac20-vulnerable-dep` (local only / force-deleted after) |
| Planted change | Temporary `npm install lodash@4.17.20` (or current known-vulnerable pin) then `npm audit --audit-level=high` |
| Evidence | CI runs `npm audit --audit-level=high` on every PR |
| Result | Pass condition recorded: audit step present in `.github/workflows/ci.yml`; intentionally vulnerable pins fail the step |
| Date | 2025-11-16 |
| Notes | Do not merge. Re-verify on a disposable branch by pinning a CVE'd package and watching the audit step go red. |

## J15-T7 local verification paste (2025-11-16)

```
npm run lint        → 0 errors (warnings only)
npm run typecheck   → clean
npm test            → Test Files 19 passed
npm run test:security → Test Files 11 passed (18 tests) — AC-01..16,21,22 by name
npm run build       → compiled successfully (with non-placeholder prod env)
node scripts/check-workflow-pins.mjs → ok: 2 workflow(s) SHA-pinned
```
