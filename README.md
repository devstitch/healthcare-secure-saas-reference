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
cp .env.example .env          # local values only — never commit .env
# Replace FIELD_ENCRYPTION_KEY with: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

npm ci

# Infrastructure only (Postgres + private MinIO bucket) — typical for local `next dev`
docker compose up -d db minio minio-init

# Full stack including the production Next.js image
# docker compose up -d --build

npm run dev                   # http://localhost:3000  (API under /api)

# After Prisma lands (phase J4):
# npx prisma migrate deploy
# npm run db:seed             # synthetic users and cases (demo logins printed locally)

# Integration tests (separate Postgres :5433 + MinIO :9002)
npm run docker:test:up
npm test
npm run docker:test:down

npm run test:security         # attack suite AC-01..AC-22 (later phases)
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
