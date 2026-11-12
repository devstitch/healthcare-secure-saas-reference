# ADR-001: Technology stack

- Status: Accepted — superseded by [ADR-005](ADR-005-nextjs-fullstack-supabase.md) once approved
- Date: Week 1, Monday
- Deciders: Principal Engineer (with Backend Engineer, Frontend Engineer)

## Context

We need a stack the whole team can read and review within one week, that makes trust boundaries visible, and that runs locally with one command for reviewers of a public repo.

## Decision

TypeScript end to end: Next.js frontend, separate NestJS/Express API, PostgreSQL via Prisma, MinIO (S3-compatible) for files, Zod for shared schemas, pino for logging, Docker Compose locally, GitHub Actions for CI.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Next.js full-stack (API routes only) | Fewer moving parts | Browser/server boundary less visible; easy to leak server code into client |
| Python (FastAPI) backend | Strong typing via Pydantic | Two languages for a five-person team in one week |
| Firebase / BaaS | Fast | Hides the authorization layer we are trying to learn |

## Security consequences

- Separate API makes TB1→TB2 explicit and testable with Supertest.
- Shared Zod schemas prevent frontend/backend validation drift.
- Prisma parameterises queries by default (SQL injection risk limited to raw queries, which are banned without review).
- S3-compatible storage lets us practise signed URLs exactly as in AWS.
