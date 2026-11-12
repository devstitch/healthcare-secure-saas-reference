# CLAUDE.md — SecureFlow (devstitch-secureflow-reference)

## What this repo is
A learning reference for DevStitch's secure-engineering program: a client onboarding and
document intake portal with three roles (CUSTOMER, TEAM, ADMIN). Goal: provable security,
not feature depth. Every security control needs an automated test that fails if the
control is removed.

## Source of truth (read before changing code)
- docs/03-architecture.md          stack, module layout, request pipeline
- docs/04-data-flow-trust-boundaries.md
- docs/06-access-control.md        policy, matrix, masking views, DB grants
- docs/09-security-approach.md     errors, sessions, crypto, rate limits, audit, logging, config
- docs/10-api-contract.md          endpoints, schemas, state machine, data model
- docs/11-backend-implementation-rules.md   R1–R12 (non-negotiable)
- docs/07-security-acceptance-criteria.md   AC-01..AC-22
If code and docs disagree, the docs win. To deviate, write an ADR in docs/adr/ and stop
for Asad's approval. Never silently change the contract.

## Stack (fixed)
TypeScript strict · npm workspaces monorepo · apps/api: Express + Prisma + PostgreSQL ·
apps/web: Next.js (App Router) · packages/policy · packages/schemas (Zod) ·
MinIO (S3 API) · pino · Vitest + Supertest · Playwright · Docker Compose · GitHub Actions.

## Hard rules
1. Never commit secrets, .env files or real personal data. Synthetic data only (Faker).
2. No new endpoint unless it is in docs/10. No new data field unless it is in docs/01.
3. Authorization only via packages/policy (can(), loadAuthorizedCase(), scoped list queries).
4. Owner/actor/role always from req.user — never from the request.
5. Strict Zod parsing for every params/query/body; unknown keys rejected.
6. Responses only via role DTOs; never return Prisma models.
7. Never log bodies, tokens, cookies, PII, national IDs, signed URLs.
8. State change + audit event in the same DB transaction; reveal/download fail closed.
9. Frontend: no tokens in localStorage/sessionStorage; buttons driven by allowedActions.
10. No hand-rolled crypto; Argon2id for passwords, AES-256-GCM for nationalId.

## Workflow
- One branch per phase: feat/api-j<N>-<name> or feat/web-h<N>-<name>. Small commits,
  conventional messages. Never commit directly to main.
- Named test cases in each phase prompt (e.g. J8-T3, H10-T2) must exist with those names.
- Before saying "done": run `npm run lint && npm run typecheck && npm test` (and
  `npm run test:security` once it exists) and report the real output.
- Fill the PR template security checklist honestly; list anything not done.
- Do not modify files owned by another person's area without saying so in the PR.
- Ask before adding a dependency; prefer well-maintained packages.
- Stop at the end of each phase and summarise: files changed, tests run, open questions.

## Ownership
Junaid builds ALL backend work in docs/: apps/api, packages/policy, packages/schemas,
database, Docker, tests/security, CI (phases J1–J15).
Hassan builds ALL frontend work in docs/: apps/web, check-bundle script, e2e tests
(phases H1–H15).
Asad does not write code: he reviews every phase for architecture, quality and security
(prompts A1–A5) and must APPROVE before merge. Asad-ul-Haq independently verifies with
attack testing (Q-prompts). Saboor owns docs 00–02.
