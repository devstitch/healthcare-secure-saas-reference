## What does this PR do?

<!-- One or two sentences. Link the issue. -->

## Security checklist

- [ ] Routes are in `docs/10-api-contract.md` and use the policy module (R3)
- [ ] Inputs parsed with strict schemas (R2); owner/actor from session (R4)
- [ ] Responses use role-specific DTOs; errors follow the error contract (R7)
- [ ] New data fields classified and masked (R12)
- [ ] No PII, secrets, tokens or bodies in logs (R8)
- [ ] Audit events written in the same transaction (R6)
- [ ] No secret literals; new env vars added to schema + `.env.example` (R9)
- [ ] A test fails if this control is removed; bug fixes include a regression test

## Trust boundaries touched

<!-- TB1 Browser→API, TB2→TB3 DB, TB2→TB3 Storage, TB2→TB4 Vendors, CI -->

## How was this tested?
