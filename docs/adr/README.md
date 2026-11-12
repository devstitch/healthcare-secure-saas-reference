# Architecture Decision Records

An ADR captures one significant decision: the context, the choice, the alternatives and the consequences. Write one whenever a decision affects security, data handling or the API contract, or whenever the implementation deviates from the spec.

| ADR | Title | Status |
|---|---|---|
| [ADR-001](ADR-001-stack.md) | Technology stack | Accepted |
| [ADR-002](ADR-002-authorization-model.md) | Central policy module with RBAC + ABAC | Accepted |
| [ADR-003](ADR-003-file-storage.md) | Private object storage with signed URLs | Accepted |
| [ADR-004](ADR-004-field-encryption.md) | Application-level encryption for national ID | Accepted |

## Template

```markdown
# ADR-00X: <title>

- Status: Proposed | Accepted | Superseded by ADR-00Y
- Date: YYYY-MM-DD
- Deciders: <names>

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
