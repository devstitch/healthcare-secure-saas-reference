# ADR-002: Central policy module with RBAC + ABAC

- Status: Accepted — amended by [ADR-005](ADR-005-nextjs-fullstack-supabase.md) once approved (RLS becomes required, not optional)
- Date: Week 1, Monday
- Deciders: Principal Engineer, Backend Engineer

## Context

The most common serious vulnerability in SaaS products is broken access control (IDOR, missing ownership checks). Role checks scattered across controllers drift and get forgotten on new endpoints.

## Decision

- All authorization decisions go through one pure function `can(user, action, resource, ctx)` in `packages/policy`.
- RBAC defines what a role may do; ABAC attributes (owner, assignee, status, active break-glass) decide whether it applies to this resource.
- Single resources are loaded with `loadAuthorizedCase()`; lists use scoped queries.
- Invisible resources return 404; visible-but-forbidden actions return 403; all denials are audited.
- The same function computes `allowedActions` for the frontend.
- Optional Postgres RLS mirrors the rules as defence in depth.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Inline checks per controller | Quick | Inconsistent, easy to miss, hard to review |
| External policy engine (OPA / Cedar) | Powerful, auditable | Too much new tooling for Week 1; revisit for multi-tenancy |
| RLS only | Enforced in DB | Hard to express transitions and break-glass; errors surface late |

## Security consequences

- One place to review; CODEOWNERS on `packages/policy`.
- Unit tests for every role × action; AC-01..AC-09 test the integrated behaviour.
- Risk: a route that forgets to call the policy. Mitigation: R3, PR checklist, attack tests per endpoint (R11).
