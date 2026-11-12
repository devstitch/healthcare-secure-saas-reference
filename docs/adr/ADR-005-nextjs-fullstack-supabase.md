# ADR-005: Next.js full-stack (route handlers) on Supabase

- Status: Proposed — awaiting Principal Engineer (Asad) approval. Supersedes [ADR-001](ADR-001-stack.md) on approval; amends [ADR-002](ADR-002-authorization-model.md) and [ADR-003](ADR-003-file-storage.md).
- Date: 2026-11-12
- Deciders: Principal Engineer (approval), Backend Engineer, Frontend Engineer

## Context

ADR-001 chose a separate Express API with Prisma, MinIO and a custom Argon2id session system. The team wants to:

- run the UI and the API as **one Next.js app** (App Router route handlers), and
- use **Supabase** (Postgres, Auth, Storage) instead of Prisma, MinIO and the hand-built session table.

ADR-001 rejected "Next.js full-stack" because the browser/server boundary is less visible and server code can leak into the client. This ADR must answer that objection. It must also deal with a new fact: Supabase exposes its own REST, Auth and Storage APIs. Any user can copy their own access token out of their cookie (dev tools) and call those APIs directly, **bypassing our route handlers**.

## Decision

### Shape

- One Next.js app in `apps/web`. The API from [10](../10-api-contract.md) is implemented as **route handlers under `/api/*`**. Shared `packages/policy` and `packages/schemas` stay.
- All server code lives in `apps/web/src/server/**`. Every file there starts with `import "server-only"`, so importing it from a client component fails the build.
- **Server Actions are banned** (`"use server"` fails a CI check). Each Server Action is an implicit endpoint outside the contract, so all mutations go through documented route handlers.
- Every route handler is built with one wrapper, `defineRoute()`, which runs the mandatory pipeline (03 §5). A route-inventory test fails if any `app/api/**/route.ts` export is not built with `defineRoute()` or is not listed in docs/10.
- `src/proxy.ts` (called `middleware.ts` before Next.js 16) sets the request ID and security headers and refreshes the Supabase session cookie. **It never makes authorization decisions**: middleware can be skipped (for example CVE-2025-29927), so every route handler re-authenticates.
- Pages may call `getCurrentUser()` for route guards. They load data through the `/api` client and never import Supabase clients or repositories.

### Authentication: Supabase Auth

- Email and password via Supabase Auth, called **only from route handlers** (`/api/auth/*`). There is **no Supabase client in the browser**, so no Supabase URL or key reaches the bundle.
- `@supabase/ssr` writes the session cookies from the server with `httpOnly: true`, `secure: COOKIE_SECURE`, `sameSite: 'lax'`. JavaScript never sees a token.
- Every request authenticates with `supabase.auth.getUser()`, which is verified by the Auth server. Unverified `getSession()` or local cookie decoding is never used for authorization.
- `role` and `is_active` come from `public.profiles` on every request. `user_metadata` is never used: it is user-editable. JWT custom claims are never used either, because they stay stale until the next refresh.
- Public sign-up is disabled in Supabase Auth. `POST /api/auth/register` creates users with the admin API and always returns the same generic response.

### Data access: policy first, RLS as the database guard

| Client | Key | Postgres role | Used for |
|---|---|---|---|
| User client | Publishable key + the user's access token | `authenticated` (RLS applies) | Visibility checks and scoped lists |
| Service client | Secret (service-role) key | `service_role` (bypasses RLS) | Reading sensitive columns **after** `can()` allows; calling write RPCs; Storage; Auth admin |

- `packages/policy` `can()` stays the **primary** authorization decision in every route handler. That is unchanged from ADR-002.
- **RLS is required**, no longer optional. It is enabled on every table in `public`, with policies that mirror row visibility, and every policy also requires an active profile.
- The `authenticated` role gets **SELECT only, and only on non-sensitive columns**:
  - It cannot read `date_of_birth`, `phone`, `address`, `reason` or `national_id_enc`.
  - It cannot read `case_notes` as a customer.
  - It cannot read `audit_events` unless it is an admin.
  - So a token used directly against Supabase REST cannot bypass masking or reveal auditing.
- `anon` has no grants. `authenticated` has no INSERT, UPDATE or DELETE on any table.
- **All writes go through Postgres functions (RPCs) whose EXECUTE is granted only to `service_role`.** Each function performs the change **and** its audit insert in one transaction. That replaces Prisma transactions, which PostgREST cannot do across calls.
- `audit_events` and `status_changes` are append-only. `service_role` has no UPDATE, DELETE or TRUNCATE on them, and a trigger rejects UPDATE and DELETE.
- Schema, RLS, grants and functions are SQL migrations in `supabase/migrations`. TypeScript types are generated with `supabase gen types`.

### Files: Supabase Storage

- Private bucket `case-documents` with a 10 MB size limit and a pdf/jpeg/png MIME allowlist, as defence in depth. There are **no `storage.objects` policies** for `anon` or `authenticated`, so only the service client can upload or sign.
- The same controls as ADR-003 apply: magic bytes checked in the route handler, key `cases/{caseId}/{uuid}`, and `createSignedUrl(key, 60, { download: true })`, which sets an attachment disposition. URLs are served from the Supabase origin, never the app origin.

### Local and CI

- The Supabase CLI local stack (`supabase start`) replaces Docker Compose. `supabase db reset` applies the migrations, and `npm run db:seed` creates synthetic users and cases with Faker.
- API and attack tests run against `next start` on the local stack, using `fetch` with a cookie-jar helper. That replaces Supertest.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Keep ADR-001 (Express + Prisma + MinIO) | Boundary very explicit; already specified | Two apps to run; the team prefers one Next.js codebase and managed auth/storage |
| Next.js + Supabase with RLS as the **only** authorization | Least server code | Transitions, break-glass and 404-vs-403 are hard in SQL; errors surface late; conflicts with ADR-002 |
| Next.js + Supabase, service-role key for everything | Simple; policy-only | A token used directly against Supabase REST meets no database guard; one forgotten filter is an IDOR |
| Supabase client in the browser (official quick-start pattern) | Less backend code | Tokens readable by JavaScript; browser talks to the database directly; breaks the "no tokens in JS" rule |
| Supabase used only as Postgres, custom Argon2id sessions kept | Keeps docs/09 §2 as written | Re-implements what Supabase Auth provides; two identity stores |

## Security consequences

**Better**
- Managed, tested auth: refresh-token rotation with reuse detection, and no hand-rolled session store.
- RLS and column grants form a real second layer under the policy module.
- Same-origin API: no CORS surface at all, and the Origin check compares against one origin.

**New risks and their mitigations**

| Risk | Mitigation | Test |
|---|---|---|
| Server code or the secret key leaks into the client bundle | `server-only` imports; no `NEXT_PUBLIC_SUPABASE_*`; bundle check scans for key prefixes and env names | AC-17 |
| Implicit endpoints (Server Actions) bypass the pipeline | `"use server"` banned in CI; route-inventory test | AC-24 |
| Authorization put in `proxy.ts` and bypassed | Rule R13: proxy never authorizes; every handler authenticates | AC-24 |
| User calls Supabase REST/Storage/Auth directly with their own token | RLS on every table, column grants, no write grants, no storage policies; Auth rate limits configured | AC-23 |
| Service-role key bypasses RLS everywhere | Imported only by repositories, storage and auth-admin modules (lint rule); it never reaches the browser; rotation checklist | AC-17, review |
| Write RPCs callable by `authenticated` (Postgres grants EXECUTE to PUBLIC by default) | Migration revokes EXECUTE from `public, anon, authenticated` and alters default privileges | AC-23 |
| Deactivated user's access token stays valid until it expires | `profiles.is_active` checked per request and inside RLS; all sessions revoked on deactivation; JWT expiry 15 min | AC-21 |
| Password hashing changes from Argon2id to bcrypt (Supabase Auth); bcrypt truncates at 72 bytes | Password length 12–72 characters and ≤ 72 bytes, enforced in the schema | AC-16 + unit test |
| Idle and absolute session limits are plan features on hosted Supabase | Configured in `supabase/config.toml` locally; documented as a deployment requirement | AC-15 |
| In-memory rate limits do not span multiple server instances | Accepted for Week 1 (single `next start`); shared store required before multi-instance deploy | AC-16 |

## Other consequences

- Ownership inside `apps/web`: the Backend Engineer owns `src/app/api/**`, `src/server/**`, `src/proxy.ts` and `supabase/**`. The Frontend Engineer owns the rest of `apps/web`. CODEOWNERS reflects this.
- The API path prefix becomes `/api`. The password maximum becomes 72. The data model moves from the Prisma schema to SQL. `users` becomes `profiles` (linked to `auth.users`), and the `sessions` table is removed because Supabase Auth manages sessions.
- Deploying to a serverless platform may cap request bodies below 10 MB. That would need direct-to-storage signed uploads, which is out of scope for Week 1.
- Docs updated with this ADR: 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, the team playbooks, the week-1 plan, README, CLAUDE.md, `.env.example` and CODEOWNERS.
