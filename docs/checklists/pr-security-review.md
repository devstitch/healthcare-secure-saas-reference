# Checklist — PR Security Review

Use on every PR. Copy into the PR description (the PR template already includes the short version).

## Access control
- [ ] Every new/changed route is in [10-api-contract.md](../10-api-contract.md)
- [ ] Route goes through `loadAuthorizedCase()` or a scoped list query
- [ ] Owner/actor/role come from the `defineRoute()` user (`getUser()` + `profiles`), not the request, `user_metadata` or JWT claims
- [ ] 404 for invisible, 403 for forbidden; `ACCESS_DENIED` audited
- [ ] Tried: can another customer / an unassigned team member reach this by changing an ID?

## Input and output
- [ ] Strict schema for params, query and body
- [ ] Response built from a role-specific DTO (no raw rows)
- [ ] Error responses follow the error contract; no stack, SQL or paths

## Data handling
- [ ] New fields classified in [01](../01-data-classification.md) and masked in the right views
- [ ] No PII, secrets, tokens or bodies in logs
- [ ] Audit event written in the same transaction (correct action name)

## Secrets and config
- [ ] No secret literals in code, tests or fixtures
- [ ] New env vars added to `env.schema.ts` and `.env.example` (placeholder values only)

## Dependencies
- [ ] New dependency justified, maintained, no known high/critical CVEs

## Tests
- [ ] A test fails if this control is removed
- [ ] Bug fix includes a regression test
