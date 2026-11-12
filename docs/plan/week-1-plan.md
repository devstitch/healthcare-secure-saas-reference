# Week 1 Plan — Secure Engineering Foundation

## Objective

Build **SecureFlow**, a small SaaS-style intake system with three roles (Customer, Team Member, Admin) as a single Next.js application, and demonstrate that it is secure against unauthorized data access and follows the Week 1 concepts.

> **Guiding principle:** feature depth is not the goal — provable security is. If a control has no attack test that fails when the control is removed, it is not done.

## Week 1 topics → where they live

| # | Topic | Doc |
|---|---|---|
| 1 | Data classification | [01](../01-data-classification.md) |
| 2 | Data-flow mapping and trust boundaries | [04](../04-data-flow-trust-boundaries.md) |
| 3 | Authentication vs authorization | [06 §1](../06-access-control.md) |
| 4 | RBAC / ABAC and least privilege | [06](../06-access-control.md) |
| 5 | Server-side authorization and resource ownership | [06 §5](../06-access-control.md), [11](../11-implementation-rules.md) |
| 6 | Secure API design and input validation | [10](../10-api-contract.md), [09 §1](../09-security-approach.md) |
| 7 | Secrets management and environment separation | [09 §8](../09-security-approach.md), [03 §8](../03-architecture.md) |
| 8 | Sensitive-data logging, redaction, audit trails | [09 §6–7](../09-security-approach.md) |
| 9 | Secure file upload/download | [09 §5](../09-security-approach.md) |
| 10 | Production vs development data access | [09 §10](../09-security-approach.md) |
| 11 | Secure SDLC: PR review, scanning, SAST, CI | [12](../12-secure-sdlc-ci.md) |
| 12 | OWASP ASVS / principles | [08](../08-asvs-mapping.md) |

## Workstreams

| Workstream | Scope |
|---|---|
| Server | `src/server/**`, `src/app/api/**`, `prisma/`, Docker, `tests/{unit,integration,security}`, CI |
| UI | `src/app/(public|customer|team|admin)/**`, `src/components`, `src/client`, `src/middleware.ts` headers/CSP, `tests/e2e`, bundle check |
| Architecture review | Reviews every change against docs 03–12 for architecture, quality and security |
| QA | Independent attack testing and evidence |
| Product | Classification, responsibility matrix, demo narrative |

## Day-by-day plan

| Day | Server | UI | Review / QA |
|---|---|---|---|
| Mon | Project setup, Docker, config, data layer | Setup, build safety, client API layer with mocks | Spec consistency check; acceptance criteria |
| Tue | `withApi()` pipeline, logging, rate limits, auth & sessions | Auth pages, session handling, layout & error pages | Review each phase; IDOR tests first |
| Wed | Policy, schemas & crypto, cases API & queries | Customer screens, team review screens | Mid-week audit; upload/leakage tests |
| Thu | Documents, reveal & break-glass, workflow & admin | Reveal, upload/download, admin console | Full attack pass |
| Fri | Attack suite, CI, release | Hardening, e2e, demo | Sign-off; live "break it" demo |

## Demo script (45 min)

| Time | Segment |
|---|---|
| 5 min | Context, data classification, responsibility boundaries |
| 10 min | Architecture: Next.js layers, data-flow diagram, trust boundaries (incl. Server → Client props), policy module, key ADRs |
| 10 min | Live walkthrough Customer → Team → Admin: masking, reveal, break-glass, audit log |
| 10 min | Live "break it": IDOR, mass assignment, status abuse, file abuse, log search; attack suite green in CI |
| 5 min | CI: secret scan blocking a planted key; SAST and dependency results |
| 5 min | Lessons learned, open risks, Week 2 plan |

## Definition of Done

- [ ] AC-01..AC-22 pass as automated tests in CI.
- [ ] Every Route Handler uses `withApi()` (auth, schema, policy); every page reads via `src/server/queries`.
- [ ] Every field in the data model is in the classification register.
- [ ] No PII or secrets in application logs (AC-13) or client bundles (AC-17).
- [ ] CI runs secret scanning, SAST, dependency scan, container scan, tests, attack suite and e2e on every PR.
- [ ] Docs complete: 00–12, ≥ 4 ADRs, checklists, learning notes.
- [ ] A new developer can clone and run with the README only.
- [ ] Public-release checklist signed off.

## Roadmap: Weeks 2–4

| Week | Theme | Additions |
|---|---|---|
| 2 | Identity hardening & AI safety | MFA (TOTP), password reset, real malware scanning (ClamAV), "AI case summary" sending redacted data to an LLM vendor — prompt injection via documents, PII minimisation, vendor boundary |
| 3 | Multi-tenancy & infrastructure | Tenant isolation + tests, Postgres RLS everywhere, IaC with secure defaults, KMS-managed keys, backups and retention jobs |
| 4 | Mobile, operations & reuse | Mobile client on the same API, monitoring/alerting on audit events, incident runbook, ASVS Level 2 gap review, extract the reusable checklist pack |

## Risks & mitigations

| Risk | Mitigation |
|---|---|
| Scope creep into features instead of controls | Freeze features Monday; new feature needs a security reason |
| Authz checks scattered across route handlers and pages | Single policy module + `queries/`; CODEOWNERS; review checklist |
| Sensitive data leaking through Server → Client Component props | DTO-only props, `server-only`, bundle check, review rule R7/R13/R14 |
| Attack tests written last and skipped | Tests written with each phase; CI gates merge |
| Secrets or real data leak into a public repo | Push protection from day 1; history scan before publishing; synthetic data only |
| Learning stays in people's heads | Learning notes and ADRs are part of Definition of Done |
