# CLAUDE.md — SecureFlow

## What this repo is
A secure-engineering reference: a client onboarding and document intake portal with three
roles (CUSTOMER, TEAM, ADMIN), built as ONE Next.js application. Goal: provable security,
not feature depth. Every security control needs an automated test that fails if the
control is removed.

## Source of truth (read before changing code)
- docs/03-architecture.md          Next.js layout, layers, withApi() pipeline, server/client boundary
- docs/04-data-flow-trust-boundaries.md
- docs/06-access-control.md        policy, matrix, masking views, DB grants
- docs/09-security-approach.md     errors, sessions, crypto, rate limits, audit, logging, config
- docs/10-api-contract.md          endpoints (/api/*), schemas, state machine, data model
- docs/11-implementation-rules.md  R1–R15 (non-negotiable)
- docs/07-security-acceptance-criteria.md   AC-01..AC-22
If code and docs disagree, the docs win. To deviate, write an ADR in docs/adr/ and stop
for architecture-review approval. Never silently change the contract.

## Stack (fixed)
Next.js (App Router) + TypeScript strict — one app for UI and API.
API = Route Handlers in src/app/api/** wrapped with withApi(). Pages = Server Components
that read via src/server/queries/*. Mutations only via Route Handlers (no Server Actions).
Prisma + PostgreSQL · MinIO (S3 API) · Zod (src/shared/schemas) · pino · Vitest ·
Playwright · Docker Compose · GitHub Actions. Node.js runtime for anything using DB,
crypto or logging; middleware.ts only sets request IDs and headers.

## Layout
src/app (pages + api) · src/server (server-only: config, http, auth, policy, services,
repos, dto, queries, audit, logging, crypto, storage, db) · src/shared/{schemas,types} ·
src/client (browser API client) · src/components · src/lib (UI utils) · src/mocks (MSW for
unit/web only) · prisma/ · tests/{unit,integration,security,web,e2e} · scripts/

## Hard rules
1. Never commit secrets, .env files or real personal data. Synthetic data only (Faker).
2. No new endpoint unless it is in docs/10. No new data field unless it is in docs/01.
3. Authorization only via src/server/policy (can(), loadAuthorizedCase(), scoped lists).
4. Owner/actor/role always from the server session — never from the request.
5. Strict Zod parsing for every params/query/body; unknown keys rejected.
6. Responses and Server Component data only via role DTOs; never Prisma models.
7. Every file in src/server imports "server-only"; client code never imports src/server.
8. Pages/components never import Prisma or repos; they read via src/server/queries.
9. Never log bodies, tokens, cookies, PII, national IDs, signed URLs.
10. State change + audit event in one DB transaction; reveal/download fail closed.
11. No tokens in localStorage/sessionStorage; UI actions driven by allowedActions.
12. No hand-rolled crypto; Argon2id for passwords, AES-256-GCM for nationalId.

## Workflow
- One branch per phase: feat/srv-j<N>-<name> (server) or feat/ui-h<N>-<name> (UI).
  Small commits, conventional messages. Never commit directly to main.
- Named test cases in each phase (e.g. J8-T3, H10-T2) must exist with those names.
- Before saying "done": run `npm run lint && npm run typecheck && npm test` (plus
  `npm run test:security` / `npm run test:e2e` / `npm run check:bundle` when they exist)
  and report the real output.
- Fill the PR template security checklist honestly; list anything not done.
- Do not change files outside your workstream without saying so in the PR.
- Ask before adding a dependency.
- Stop at the end of each phase and summarise: files changed, tests run, open questions.

## Workstreams
Server: src/server, src/app/api, src/shared/schemas, prisma, docker, tests/{unit,
integration,security}, CI, request-ID/baseline headers in middleware.ts.
UI: src/app pages and layouts, src/components, src/client, CSP in middleware.ts,
tests/e2e, scripts/check-bundle.mjs.
Every phase is reviewed for architecture, quality and security and must be APPROVED
before merge.
