# Architecture Decision Records

An ADR captures one significant decision: the context, the choice, the alternatives and the consequences. Write one whenever a decision affects security, data handling or the API contract, or whenever the implementation deviates from the spec.

Numbers are never reused. A replaced decision stays in the list with status **Superseded by ADR-xxx**, and the new ADR names what it supersedes.

| ADR | Title | Status |
|---|---|---|
| [ADR-001](ADR-001-stack.md) | Technology stack | Accepted |
| [ADR-002](ADR-002-authorization-model.md) | Central policy module with RBAC + ABAC | Accepted |
| [ADR-003](ADR-003-file-storage.md) | Private object storage with signed URLs | Accepted |
| [ADR-004](ADR-004-field-encryption.md) | Application-level encryption for national ID | Accepted |
| [ADR-005](ADR-005-case-rls-opt-in.md) | Row-level security for cases (opt-in) | **Superseded by ADR-006** — cases retired; Postgres RLS revisited in Week 3 (multi-tenancy) |
| [ADR-006](ADR-006-healthcare-domain-model.md) | Healthcare domain model — patient as protected resource | Accepted |
| [ADR-007](ADR-007-care-team-access-and-emergency.md) | Care-team ABAC, minimum-necessary views, clinician emergency access | Accepted |
| [ADR-008](ADR-008-vendor-gateway-ai-summary.md) | Vendor gateway for the AI intake-summary service | Accepted |
| [ADR-009](ADR-009-workforce-mfa-and-step-up.md) | Workforce MFA, step-up, shorter staff sessions | Accepted |
| [ADR-010](ADR-010-audit-hash-chain.md) | Hash-chained audit of every PHI access | Accepted |
| [ADR-011](ADR-011-admin-patient-lookup.md) | Admin patient lookup (exact name + MRN) and legal-hold flag in admin ref | Proposed |

## Template

```markdown
# ADR-00X: <title>

- Status: Proposed | Accepted | Superseded by ADR-00Y
- Date: YYYY-MM-DD

## Context
What problem are we solving? What constraints apply (security, time, skills)?

## Decision
What we chose.

## Alternatives considered
| Option | Pros | Cons |

## Security consequences
What gets better, what new risks appear, which tests cover it.

## Other consequences
```
