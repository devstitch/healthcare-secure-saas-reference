# ADR-001: Technology stack — single Next.js application

- Status: Accepted
- Date: Week 1, Monday

## Context

We need a stack the whole team can read and review within one week, that makes trust boundaries visible, and that runs locally with one command for reviewers of a public repo.

## Decision

One **Next.js (App Router) + TypeScript** application for both UI and API:

- API as **Route Handlers** under `src/app/api/**`, each wrapped by a `withApi()` pipeline.
- Server Components read data only through `src/server/queries/*` (policy + DTOs).
- Mutations only through Route Handlers (no Server Actions in Week 1).
- All server code in `src/server/**` with `import "server-only"`.
- PostgreSQL via Prisma, MinIO (S3-compatible) for files, Zod in `src/shared/schemas`, pino logging, Vitest + Playwright, Docker Compose, GitHub Actions.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Next.js frontend + separate Express/NestJS API | Very explicit browser→API boundary | Two apps, two deployments, CORS; more setup in one week |
| Next.js with Server Actions for all mutations | Less code | Each action is a public endpoint that is easy to forget to authorize; harder to rate-limit and audit uniformly |
| Firebase / BaaS | Fast | Hides the authorization layer we are trying to learn |

## Security consequences

- Same origin for UI and API → no CORS; CSRF handled by SameSite=Lax + Origin check in `withApi()`.
- New trust boundary to manage: **Server Component → Client Component props**. Mitigated by DTO-only props, `server-only`, R13–R14 and the bundle check.
- Edge middleware is limited to headers and request IDs; all DB/crypto/logging runs on the Node.js runtime.
- Prisma parameterises queries by default; raw queries are banned without review.
