## What does this PR do?

<!-- One or two sentences. Link the issue. -->

## Security checklist

- [ ] Routes are in `docs/10-api-contract.md`, built with `defineRoute()`, and use the policy module (R1, R3)
- [ ] Inputs parsed with strict schemas (R2); owner/actor from session (R4)
- [ ] Responses use role-specific DTOs; errors follow the error contract (R7)
- [ ] New data fields classified and masked (R12); new tables have RLS, column grants and `service_role`-only write RPCs
- [ ] No PII, secrets, tokens or bodies in logs (R8)
- [ ] Audit events written in the same RPC/transaction (R6)
- [ ] No secret literals; new env vars added to schema + `.env.example` (R9)
- [ ] `server-only` on server code; no Server Actions; no Supabase client or secrets in the browser (R13)
- [ ] A test fails if this control is removed; bug fixes include a regression test

## Trust boundaries touched

<!-- TB1 Browser→route handlers, TB2→TB3 Supabase Auth / Postgres / Storage, TB1→TB3 direct Supabase access, TB2→TB4 Vendors, CI -->

## How was this tested?
