# 12 — Secure SDLC & CI Pipeline

**Owner:** Backend Engineer · **Reviewer:** Principal Engineer

## CI checks (every PR, all must pass to merge)

| Check | Tool (suggested) | Fails the build when |
|---|---|---|
| Secret scanning | gitleaks + GitHub secret scanning with push protection | Any credential pattern is committed |
| SAST | CodeQL (free on public repos) and/or Semgrep | High-severity findings |
| Dependency scanning | `npm audit` / osv-scanner + Dependabot | High or critical known vulnerabilities |
| Container scan | Trivy on the `apps/web` production image | Critical OS / library vulnerabilities |
| Lint & types | ESLint (with security plugin, `server-only` import rules, service-client import allowlist) + `tsc --strict` | Errors |
| Boundary check | `npm run check:boundary` | Any `"use server"`; any `src/server/**` file without `import "server-only"`; any `NEXT_PUBLIC_*` variable |
| Database lint | `supabase db lint` + `db-hardening.test.ts` | Any public table without RLS; any function executable by `anon`/`authenticated` that writes; any UPDATE/DELETE grant on audit tables |
| Unit & API tests | Vitest; API tests via `fetch` against `next start` on a local Supabase stack | Any failure |
| Security attack suite | `tests/security/*` (incl. direct-Supabase AC-23 and route inventory AC-24) | Any control can be bypassed |
| Client bundle check | Custom script | Secret-like strings, Supabase key prefixes (`sb_secret_`, service-role JWT), the Supabase URL or `SUPABASE_*` names in the client build |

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
    steps:
      - uses: actions/checkout@<pinned-sha>
      - uses: supabase/setup-cli@<pinned-sha>
      - run: supabase start              # local Postgres, Auth, Storage in Docker
      - run: supabase db reset           # apply migrations
      - run: supabase db lint --level warning
      - run: npm ci
      - run: npm run lint && npm run typecheck && npm run check:boundary
      - run: npm audit --audit-level=high
      - run: npm run build && npm run check:bundle
      - run: npm test                    # starts `next start` against the local stack
      - run: npm run test:security
      # env for tests comes from `supabase status -o env`, never from repo secrets
  codeql:
    permissions: { contents: read, security-events: write }
    # github/codeql-action init + analyze (pinned)
  container:
    # build images, run Trivy with --severity CRITICAL --exit-code 1
```

> Pin every third-party action to a full commit SHA, not a tag.

## Repository process

- Branch protection on `main`: PR required, 1 approval, all checks green, no force-push.
- `CODEOWNERS`: Principal Engineer must approve changes to `packages/policy`, `apps/web/src/server/auth`, `apps/web/src/server/crypto`, `apps/web/src/server/supabase`, `apps/web/src/server/http`, `apps/web/src/proxy.ts`, `supabase/migrations`, `supabase/config.toml`, `.github/workflows`.
- PR template with the security checklist ([.github/pull_request_template.md](../.github/pull_request_template.md)).
- Small PRs: one module per PR, each with tests.
- Dependabot weekly; security updates reviewed within 2 working days.
- `SECURITY.md` and private vulnerability reporting enabled.

## Secure SDLC stages

| Stage | Practice |
|---|---|
| Plan | Classify new data; update data flows; threat-model new boundaries |
| Design | ADR for security-relevant decisions |
| Build | Follow R1–R13; shared schemas and policy; RLS on every table |
| Review | PR checklist; CODEOWNERS on sensitive code |
| Test | Attack tests per control; regression test per fix |
| Release | All CI checks green; release checklist |
| Operate | Audit review; dependency updates; secret rotation |
