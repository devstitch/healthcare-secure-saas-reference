# SecureFlow — Secure Engineering Reference

> **A learning reference implementation, not a certified or production-ready system.**
> All data in this repository is synthetic.

SecureFlow is a small SaaS-style **client onboarding and document intake portal**, built as a practical secure-engineering reference.

A **Customer** submits personal details and sensitive documents, a **Team Member** reviews the cases assigned to them, and an **Admin** manages users, assignment and the audit trail. The same workflow is patient intake in Healthcare, KYC onboarding in FinTech, and client onboarding in B2B SaaS.

**The goal is not feature depth. The goal is provable security:** every security claim this system makes is backed by an automated attack test that runs in CI.

---

## What it demonstrates

| Control | Where | Proven by |
|---|---|---|
| Data classification drives masking, encryption and logging | [docs/01](docs/01-data-classification.md) | AC-13, AC-22 |
| Trust boundaries and data-flow mapping (incl. Server → Client Component boundary) | [docs/04](docs/04-data-flow-trust-boundaries.md) | Threat model |
| Server-side authorization (RBAC + ABAC), resource ownership | [docs/06](docs/06-access-control.md) | AC-01 – AC-09 |
| Strict API validation, no mass assignment | [docs/10](docs/10-api-contract.md) | AC-05, AC-14 |
| Private document upload / signed-URL download | [docs/09](docs/09-security-approach.md) | AC-10 – AC-12 |
| Append-only audit log, redacted application logs | [docs/09](docs/09-security-approach.md) | AC-13, AC-22 |
| Secrets via validated server-only config | [docs/09](docs/09-security-approach.md) | AC-17, AC-19 |
| Secure SDLC: secret scan, SAST, dependency & container scan | [docs/12](docs/12-secure-sdlc-ci.md) | AC-19, AC-20 |

Full list of acceptance criteria: [docs/07-security-acceptance-criteria.md](docs/07-security-acceptance-criteria.md)

## Roles

| Role | Can | Cannot |
|---|---|---|
| Customer | Create, edit and submit own cases; upload documents; respond to info requests | See anyone else's data; change status beyond submit/respond |
| Team Member | Work on **assigned** cases; reveal masked fields with a reason (audited) | See unassigned cases; assign; manage users; read audit log |
| Admin | Manage users, assign cases, read audit log, break-glass access (flagged) | Read documents or full PII silently; edit audit events; change own role |

## Tech stack

One **Next.js (App Router) + TypeScript** application — UI and API (Route Handlers) in a single codebase — with PostgreSQL (Prisma), S3-compatible storage (MinIO locally), Zod, pino, Vitest, Playwright, Docker Compose and GitHub Actions. See [docs/03-architecture.md](docs/03-architecture.md).

## Quick start / Run locally

Requires Node.js 22+, Docker Desktop (or another Docker Engine), and the Docker Compose plugin.

```bash
# 1. Configuration (local values only — never commit .env)
cp .env.example .env
#    Replace FIELD_ENCRYPTION_KEY with the output of:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
#    The passwords in DATABASE_URL / DATABASE_MIGRATOR_URL must match SF_APP_PASSWORD /
#    SF_MIGRATOR_PASSWORD — the Postgres init script creates both roles from them on first start.

# 2. Dependencies (also generates the Prisma client)
npm ci

# 3. Infrastructure: Postgres (roles sf_app + sf_migrator) and a private MinIO bucket
docker compose up -d --wait db minio
docker compose up minio-init  # one-shot: creates the bucket, makes it private, then exits

# 4. Schema and synthetic data — both run as sf_migrator (sf_app cannot create tables)
npm run db:migrate            # prisma migrate deploy with DATABASE_MIGRATOR_URL
SEED_PASSWORD=<choose-12+-chars> npm run db:seed   # synthetic users; all demo logins use this password
#                             (required, never printed; the emails are listed after seeding)

# 5. Run
npm run dev                   # http://localhost:3000  (API under /api)
```

Full stack with the production image instead of `next dev`: run steps 1–4, then
`docker compose up -d --build`.

If Postgres was first started with different passwords, the roles already exist with the old
ones: `docker compose down -v` (deletes local data) and start again from step 3.

The local database is `secureflow_dev` (the seed only runs against databases whose name ends in
`_dev` or `_test`). If your `.env` or Docker volume still uses the old `secureflow` name, update
`DATABASE_URL` / `DATABASE_MIGRATOR_URL` from `.env.example`, then `docker compose down -v` and
start again from step 3. In development the seed fills an empty database only; it never deletes
existing data or audit history.

### Tests

```bash
npm run docker:test:up        # separate Postgres :5433 + MinIO :9002
DATABASE_MIGRATOR_URL=postgresql://sf_migrator:test-migrator@127.0.0.1:5433/secureflow_test npm run db:migrate
npm test                      # unit + integration
npm run test:security         # attack suite (AC-01..AC-16, AC-21, AC-22)
npm run docker:test:down

npm run test:e2e              # Playwright (UI workstream)
```

MinIO console (local): http://localhost:9001 — bucket `secureflow-documents` is private (no anonymous policy).

> **Image note:** MinIO no longer publishes community images on Docker Hub (Oct 2025). Compose uses `cgr.dev/chainguard/minio` and `cgr.dev/chainguard/minio-client` (same S3 API).

## Repository layout

```
src/app            Pages (Server Components) and Route Handlers under /api
src/server         Server-only: config, auth, policy, services, audit, logging, crypto, storage
src/shared         Zod schemas shared by client and server
src/client         Browser API client
src/components     UI components
prisma/            Schema, migrations, seed
tests/             unit, integration, security (AC-01..AC-22), e2e
docs/              Architecture, security specification, plan, ADRs, checklists
```

Start with the docs index: **[docs/README.md](docs/README.md)**

## Security

Found a problem? See [SECURITY.md](SECURITY.md).

## License

MIT
