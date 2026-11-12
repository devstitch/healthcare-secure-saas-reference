# 12 — Secure SDLC & CI Pipeline

**Owner:** Backend Engineer · **Reviewer:** Principal Engineer

## CI checks (every PR, all must pass to merge)

| Check | Tool (suggested) | Fails the build when |
|---|---|---|
| Secret scanning | gitleaks + GitHub secret scanning with push protection | Any credential pattern is committed |
| SAST | CodeQL (free on public repos) and/or Semgrep | High-severity findings |
| Dependency scanning | `npm audit` / osv-scanner + Dependabot | High or critical known vulnerabilities |
| Container scan | Trivy on built images | Critical OS / library vulnerabilities |
| Lint & types | ESLint (with security plugin) + `tsc --strict` | Errors |
| Unit & API tests | Vitest/Jest + Supertest | Any failure |
| Security attack suite | `tests/security/*` | Any control can be bypassed |
| Client bundle check | Custom script | Secret-like strings or non-public env names in the frontend build |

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
    steps:
      - uses: actions/checkout@<pinned-sha>
      - run: npm ci
      - run: npm run lint && npm run typecheck
      - run: npm audit --audit-level=high
      - run: npm test
      - run: npm run test:security
      - run: npm run build && npm run check:bundle
  codeql:
    permissions: { contents: read, security-events: write }
    # github/codeql-action init + analyze (pinned)
  container:
    # build images, run Trivy with --severity CRITICAL --exit-code 1
```

> Pin every third-party action to a full commit SHA, not a tag.

## Repository process

- Branch protection on `main`: PR required, 1 approval, all checks green, no force-push.
- `CODEOWNERS`: Principal Engineer must approve changes to `packages/policy`, `apps/api/src/auth`, `apps/api/src/crypto`, `.github/workflows`.
- PR template with the security checklist ([.github/pull_request_template.md](../.github/pull_request_template.md)).
- Small PRs: one module per PR, each with tests.
- Dependabot weekly; security updates reviewed within 2 working days.
- `SECURITY.md` and private vulnerability reporting enabled.

## Secure SDLC stages

| Stage | Practice |
|---|---|
| Plan | Classify new data; update data flows; threat-model new boundaries |
| Design | ADR for security-relevant decisions |
| Build | Follow R1–R12; shared schemas and policy |
| Review | PR checklist; CODEOWNERS on sensitive code |
| Test | Attack tests per control; regression test per fix |
| Release | All CI checks green; release checklist |
| Operate | Audit review; dependency updates; secret rotation |
