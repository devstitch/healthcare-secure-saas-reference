# SecureFlow Documentation

Everything learned and decided lives here, so this repository can grow into a reusable secure-engineering reference.

## Part A — Product & data

| Doc | What it answers |
|---|---|
| [00-product-context.md](00-product-context.md) | What are we building, for whom, and why is the data sensitive? |
| [01-data-classification.md](01-data-classification.md) | What class is every field, and how must it be handled? |
| [02-responsibility-matrix.md](02-responsibility-matrix.md) | Who is responsible for what: client, DevStitch, vendor |

## Part B — Architecture specification

> **Docs 03–06 and 09–11 are the implementation contract.** Code must match them. Any deviation needs an ADR and architecture-review approval.

| Doc | What it answers |
|---|---|
| [03-architecture.md](03-architecture.md) | Next.js app structure, stack, layers, request pipeline, server/client boundary |
| [04-data-flow-trust-boundaries.md](04-data-flow-trust-boundaries.md) | How data moves, which boundaries it crosses, which control applies |
| [05-threat-model.md](05-threat-model.md) | What can go wrong (STRIDE-lite) and which control/test covers it |
| [06-access-control.md](06-access-control.md) | AuthN vs AuthZ, RBAC + ABAC, policy module, masking views, DB privileges |
| [09-security-approach.md](09-security-approach.md) | Errors, sessions, encryption, rate limits, audit, logging, secrets, files |
| [10-api-contract.md](10-api-contract.md) | Endpoints, request schemas, state machine, data model |
| [11-implementation-rules.md](11-implementation-rules.md) | Non-negotiables R1–R15 and the PR review checklist |
| [12-secure-sdlc-ci.md](12-secure-sdlc-ci.md) | CI security checks and repository process |

## Part C — Quality

| Doc | What it answers |
|---|---|
| [07-security-acceptance-criteria.md](07-security-acceptance-criteria.md) | AC-01..AC-22 attack matrix |
| [08-asvs-mapping.md](08-asvs-mapping.md) | OWASP ASVS areas → controls → evidence |
| [qa/test-log.md](qa/test-log.md) | Manual test evidence |

## Part D — Healthcare module (Week 2)

> Engineering reference for handling PHI/ePHI; not legal advice. Index: **[healthcare/README.md](healthcare/README.md)**

| Doc | What it answers |
|---|---|
| [healthcare/00-healthcare-context.md](healthcare/00-healthcare-context.md) | PHI/ePHI, CE/BA, BAAs, Minimum Necessary, safeguards, sources |
| [healthcare/01-compliance-boundary-and-discovery.md](healthcare/01-compliance-boundary-and-discovery.md) | Engineering vs legal decisions; discovery questions |
| [healthcare/02-phi-inventory-classification.md](healthcare/02-phi-inventory-classification.md) | PHI fields and minimum-necessary views |
| [healthcare/03-ephi-data-flow.md](healthcare/03-ephi-data-flow.md) | Where ePHI enters, moves, is stored, accessed, leaves |
| [healthcare/04-access-control-iam.md](healthcare/04-access-control-iam.md) | Roles, care team, MFA, emergency access |
| [healthcare/05-security-controls.md](healthcare/05-security-controls.md) | Transit, at rest, logging, documents, integrity |
| [healthcare/06-audit-controls.md](healthcare/06-audit-controls.md) | Audit of PHI access, hash chain, reports |
| [healthcare/07-vendor-boundaries-baa.md](healthcare/07-vendor-boundaries-baa.md) | Vendors, BAA gate, AI summary service |
| [healthcare/08-production-access.md](healthcare/08-production-access.md) | Restricted production access |
| [healthcare/09-backup-retention-deletion.md](healthcare/09-backup-retention-deletion.md) | Backups, retention, deletion |
| [healthcare/10-incident-breach-escalation.md](healthcare/10-incident-breach-escalation.md) | Incident escalation |
| [healthcare/11-risk-analysis.md](healthcare/11-risk-analysis.md) | Technical risk register |
| [healthcare/12-hipaa-safeguards-mapping.md](healthcare/12-hipaa-safeguards-mapping.md) | Safeguards → controls → evidence |
| [healthcare/13-api-data-model.md](healthcare/13-api-data-model.md) | Healthcare API and data model |
| [healthcare/14-implementation-rules.md](healthcare/14-implementation-rules.md) | R16–R27 |
| [healthcare/15-hipaa-acceptance-criteria.md](healthcare/15-hipaa-acceptance-criteria.md) | HC-01..HC-30 |

## Plan

| Doc | |
|---|---|
| [plan/week-1-plan.md](plan/week-1-plan.md) | Scope, day-by-day plan, demo script, definition of done, roadmap, risks |
| [plan/week-2-plan.md](plan/week-2-plan.md) | Healthcare / HIPAA engineering week |

## Decisions, checklists, learning

- [adr/](adr/) — Architecture Decision Records
- [checklists/](checklists/) — PR review, new data field, file upload, logging, secret rotation, public release
- [learning-notes/](learning-notes/) — Week 1 learning notes
