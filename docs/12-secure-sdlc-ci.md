# 12 — Secure SDLC & CI Pipeline

## CI checks (every PR, all must pass to merge)

| Check | Tool (suggested) | Fails the build when |
|---|---|---|
| Secret scanning | gitleaks + GitHub secret scanning with push protection | Any credential pattern is committed |
| SAST | CodeQL (free on public repos) and/or Semgrep | High-severity findings |
| Dependency scanning | `npm audit` / osv-scanner + Dependabot | High or critical known vulnerabilities |
| Container scan | Trivy on the built image | Critical OS / library vulnerabilities |
| Lint & types | ESLint (next, security, jsx-a11y) + `tsc --noEmit` (strict) | Errors |
| Unit & integration tests | Vitest (with Postgres + MinIO services) | Any failure |
| Security attack suite | `tests/security/*` (Vitest) | Any control can be bypassed |
| End-to-end | Playwright against `next start` | Any failure |
| Client bundle check | `scripts/check-bundle.mjs` after `next build` | Secret-like strings or non-public env names in client chunks |

## Example workflow skeleton

```yaml
# .github/workflows/ci.yml
name: ci
on: [pull_request, push]
permissions:
  contents: read                     # least privilege by default
jobs:
  secrets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<pinned-sha>
        with: { fetch-depth: 0 }
      - uses: gitleaks/gitleaks-action@<pinned-sha>
  test:
    runs-on: ubuntu-latest
    services:
      postgres: { image: postgres:16, env: { POSTGRES_PASSWORD: ci-only-generated } }
      minio:    { image: minio/minio, … }
    steps:
      - uses: actions/checkout@<pinned-sha>
      - run: npm ci
      - run: npm run lint && npm run typecheck
      - run: npm audit --audit-level=high
      - run: npx prisma migrate deploy
      - run: npm test
      - run: npm run test:security
      - run: npm run build && npm run check:bundle
      - run: npx playwright install --with-deps && npm run test:e2e
  codeql:
    permissions: { contents: read, security-events: write }
    # github/codeql-action init + analyze (pinned)
  container:
    # docker build, then Trivy with --severity CRITICAL --exit-code 1
```

> Pin every third-party action to a full commit SHA, not a tag.

## Repository process

- Branch protection on `main`: PR required, 1 approval, all checks green, no force-push.
- `CODEOWNERS`: architecture reviewers must approve changes to `src/server/policy`, `src/server/auth`, `src/server/crypto`, `src/server/http`, `src/middleware.ts` and `.github/workflows`.
- PR template with the security checklist ([.github/pull_request_template.md](../.github/pull_request_template.md)).
- Small PRs: one phase or module per PR, each with tests.
- Dependabot weekly; security updates reviewed within 2 working days.
- `SECURITY.md` and private vulnerability reporting enabled.

## Secure SDLC stages

| Stage | Practice |
|---|---|
| Plan | Classify new data; update data flows; threat-model new boundaries |
| Design | ADR for security-relevant decisions |
| Build | Follow R1–R15; shared schemas and policy |
| Review | PR checklist; CODEOWNERS on sensitive code |
| Test | Attack tests per control; regression test per fix |
| Release | All CI checks green; release checklist |
| Operate | Audit review; dependency updates; secret rotation |
