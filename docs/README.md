# SecureFlow Documentation

Everything the team learns and decides lives here, so this repository can grow into the reusable **DevStitch secure-engineering reference** over the next three weeks.

## Part A — Product & data (owner: Product Lead)

| Doc | What it answers |
|---|---|
| [00-product-context.md](00-product-context.md) | What are we building, for whom, and why is the data sensitive? |
| [01-data-classification.md](01-data-classification.md) | What class is every field, and how must it be handled? |
| [02-responsibility-matrix.md](02-responsibility-matrix.md) | Who is responsible for what: client, DevStitch, vendor |

## Part B — Architecture specification (owner: Principal Engineer)

> **Docs 03–06 and 09–11 are the implementation contract** (stack per [ADR-005](adr/ADR-005-nextjs-fullstack-supabase.md): Next.js full-stack on Supabase — Proposed). Backend Engineer builds the API to them, Frontend Engineer builds the UI against them, QA Lead tests against them. Any deviation needs an ADR and Principal Engineer's approval.

| Doc | What it answers |
|---|---|
| [03-architecture.md](03-architecture.md) | Components, stack, module layout, request pipeline |
| [04-data-flow-trust-boundaries.md](04-data-flow-trust-boundaries.md) | How data moves, which boundaries it crosses, which control applies |
| [05-threat-model.md](05-threat-model.md) | What can go wrong (STRIDE-lite) and which control/test covers it |
| [06-access-control.md](06-access-control.md) | AuthN vs AuthZ, RBAC + ABAC, policy module, masking views, DB privileges |
| [09-security-approach.md](09-security-approach.md) | Errors, sessions, encryption, rate limits, audit, logging, secrets, files |
| [10-api-contract.md](10-api-contract.md) | Endpoints, request schemas, state machine, data model |
| [11-backend-implementation-rules.md](11-backend-implementation-rules.md) | Non-negotiables R1–R13 and the PR review checklist |
| [12-secure-sdlc-ci.md](12-secure-sdlc-ci.md) | CI security checks and repository process |

## Part C — Quality (owner: QA Lead)

| Doc | What it answers |
|---|---|
| [07-security-acceptance-criteria.md](07-security-acceptance-criteria.md) | AC-01..AC-24 attack matrix |
| [08-asvs-mapping.md](08-asvs-mapping.md) | OWASP ASVS areas → controls → evidence |
| [qa/test-log.md](qa/test-log.md) | Manual test evidence |

## Plans and people

| Doc | |
|---|---|
| [plan/week-1-plan.md](plan/week-1-plan.md) | Scope, day-by-day plan, demo script, definition of done, roadmap, risks |
| [team/](team/) | One playbook per person: what they do, how, day by day, done-when |

## Decisions, checklists, learning

- [adr/](adr/) — Architecture Decision Records
- [checklists/](checklists/) — PR review, new data field, file upload, logging, secret rotation, public release
- [learning-notes/](learning-notes/) — each person's Week 1 notes
