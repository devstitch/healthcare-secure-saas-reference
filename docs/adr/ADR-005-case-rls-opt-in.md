# ADR-005 — Case RLS is opt-in defence-in-depth (Week 1)

- Status: Superseded by [ADR-006](ADR-006-healthcare-domain-model.md)
- Superseded: Week 2 — the `Case` model is retired; Postgres RLS is revisited with multi-tenancy in Week 3.
- Date: 2026-11-16

## Context

docs/06 §8 sketches Postgres RLS on cases as a stretch goal. The J14 migration enables
`FORCE ROW LEVEL SECURITY` on `"Case"` and adds a `case_visibility` policy. Wiring every
Case read/write through `withUserContext()` in Week 1 would touch every service and the
retention/seed paths that run as `sf_migrator`.

## Decision

1. **App authorization remains the source of truth** (`src/server/policy`). RLS is defence
   in depth, not the primary control.
2. **Opt-in:** session vars are set only when `RLS_ENABLED=true` (env; see `.env.example`).
   Default is off for local/dev/prod Week 1.
3. **Unset-context allow:** when `app.role` is empty, the policy allows all rows so
   `FORCE RLS` does not break `sf_migrator` migrations, seed, or the retention job.
   When `withUserContext()` sets `app.role` / `app.user_id`, visibility matches the
   policy module (ADMIN / owner / assignee).
4. **Tests:** J14-T14 exercises the scoped path as `sf_app` with session vars set.

## Consequences

- Production traffic does not get RLS filtering until a later phase wires
  `withUserContext()` (or an equivalent) on Case queries and flips `RLS_ENABLED`.
- Release notes must not claim “RLS on by default”.
- Removing the unset-context allow branch requires an explicit bypass role for
  migrator/retention before merge of that change.
