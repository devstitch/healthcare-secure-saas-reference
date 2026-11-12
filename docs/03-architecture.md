# 03 — Architecture

**Author:** Principal Engineer · **Status:** Updated per [ADR-005](adr/ADR-005-nextjs-fullstack-supabase.md) (Proposed — pending approval)
**Audience:** Backend Engineer (route handlers, server code, database), Frontend Engineer (UI), QA Lead (test design)

> This document, together with [04](04-data-flow-trust-boundaries.md), [05](05-threat-model.md), [06](06-access-control.md), [09](09-security-approach.md), [10](10-api-contract.md) and [11](11-backend-implementation-rules.md), is the **implementation contract**. Backend Engineer builds the API exactly to it; Frontend Engineer builds the UI against the API contract; QA Lead tests against it. Any deviation needs a short ADR in [adr/](adr/) and Principal Engineer's approval before merge.

## 1. Principles

1. **Nothing from the browser is trusted.** All authentication, authorization and validation happen in server code (route handlers), never in the browser and never only in `proxy.ts`.
2. **One place for authorization.** Every decision goes through `packages/policy` — no ad-hoc role checks.
3. **Deny by default.** A route is authenticated unless explicitly on the public allowlist; a field is hidden unless a view includes it; a table is unreadable unless an RLS policy and a column grant allow it.
4. **Least privilege everywhere** — users, team members, admins, the Postgres roles (`authenticated`, `service_role`), the storage bucket and CI tokens.
5. **Classification drives handling.** The field register in [01](01-data-classification.md) decides masking, encryption and logging.
6. **Every control has a test that fails if the control is removed.**
7. **The server/client boundary is explicit in code.** Server code lives only in `src/server/**` behind `import "server-only"`; Server Actions are not used.

## 2. System overview

```mermaid
flowchart LR
  subgraph TB1["TB1 · Untrusted client"]
    B["Browser<br/>Next.js UI · Customer / Team / Admin"]
  end
  subgraph TB2["TB2 · Next.js server (trusted)"]
    PX["proxy.ts<br/>request ID · headers · cookie refresh<br/>(no authorization)"]
    API["Route handlers /api/*<br/>defineRoute(): authn · validation · policy · audit"]
    POL["packages/policy<br/>can(user, action, resource)"]
    LOG["Logger<br/>redaction · no PII"]
    CFG["Secrets / config<br/>validated at boot"]
  end
  subgraph TB3["TB3 · Supabase (data stores)"]
    AUTH["Supabase Auth<br/>users · sessions"]
    DB[("Postgres<br/>RLS on every table")]
    S3[("Supabase Storage<br/>private bucket")]
  end
  subgraph TB4["TB4 · Third parties"]
    V["Email / AI vendor<br/>(Week 2+, stubbed)"]
  end
  B -- "HTTPS + HttpOnly session cookie (same origin)" --> PX
  PX --> API
  API --> POL
  API --> LOG
  CFG -. env .-> API
  API -- "getUser() · admin API" --> AUTH
  API -- "user client (RLS) · service client (RPC)" --> DB
  API -- "upload · sign URL (≤ 60 s)" --> S3
  API -- "redacted data only" --> V
  B -. "direct download via signed URL<br/>(issued only after authz)" .-> S3
  B -. "✘ no direct Supabase calls from the app<br/>(RLS still guards if attempted)" .-x DB
```

## 3. Technology stack

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript end to end | One language for the whole team; shared validation types |
| App | Next.js (App Router): UI **and** API route handlers under `/api/*` | One codebase and one origin; boundary kept explicit with `server-only` and `defineRoute()` |
| Validation | Zod schemas in `packages/schemas` | Single source of truth; strict parsing rejects unknown keys |
| Database | Supabase Postgres via `@supabase/supabase-js`; SQL migrations in `supabase/migrations` | RLS and column grants as a database-level guard; writes via RPC functions (transactional) |
| Auth | Supabase Auth via `@supabase/ssr` (server-side only, HttpOnly cookies) | Managed password hashing, refresh-token rotation; no hand-rolled sessions |
| File storage | Supabase Storage, private bucket | Signed URLs served from a separate origin |
| Logging | pino with redact paths (Node.js runtime only) | Structured logs with built-in redaction |
| Tests | Vitest; API/attack tests via `fetch` against `next start`; Playwright | Unit, API attack tests, UI checks |
| Local run | Supabase CLI (`supabase start`) + `npm run dev` | Postgres, Auth, Storage and Studio locally with one command |
| CI | GitHub Actions | Free CodeQL and secret scanning on public repos |

Decision record: [ADR-005](adr/ADR-005-nextjs-fullstack-supabase.md) (supersedes [ADR-001](adr/ADR-001-stack.md))

## 4. Module layout

Route handlers are **thin**: they only call `defineRoute()` with a schema and a service function. **Services** hold business rules and authorization; **repositories** are the only code that touches Supabase clients; **DTO mappers** build responses. Route handlers never touch Supabase; repositories never make authorization decisions.

```
apps/web/
├── src/proxy.ts                   # request ID, security headers + CSP nonce, Supabase cookie refresh
│                                  # (middleware.ts before Next.js 16) — NEVER authorization
├── src/app/                       # UI pages (Frontend Engineer)
│   └── api/                       # route handlers = docs/10 endpoints (Backend Engineer)
│       ├── auth/login/route.ts    #   every export = defineRoute({...})
│       ├── cases/[id]/route.ts
│       └── …
├── src/server/                    # server-only code; every file starts with import "server-only"
│   ├── config/env.ts              # Zod schema for ALL env vars; app exits if invalid
│   ├── http/
│   │   ├── define-route.ts        # the pipeline wrapper used by every route handler (§5)
│   │   ├── request-id.ts          # read X-Request-Id set by proxy.ts
│   │   ├── body-limit.ts          # JSON ≤ 100 KB; multipart only on upload route, ≤ 10 MB
│   │   ├── origin-check.ts        # Origin must equal APP_ORIGIN on state-changing requests
│   │   ├── rate-limit.ts          # named limiters (login, reveal, download …)
│   │   └── errors.ts              # AppError types + error mapper; wraps Supabase/PostgREST errors
│   ├── log/logger.ts              # pino + redact paths, no request bodies
│   ├── supabase/
│   │   ├── user-client.ts         # publishable key + user's session cookies → RLS applies
│   │   └── service-client.ts      # secret key → bypasses RLS; import allowlisted (lint rule)
│   ├── auth/
│   │   ├── current-user.ts        # auth.getUser() + profiles lookup (role, is_active) → user
│   │   └── auth.service.ts        # register (admin createUser), login, logout, revoke sessions
│   ├── policy/authorize.ts        # loadAuthorizedCase(), requireRole() — wraps packages/policy
│   ├── crypto/field-crypto.ts     # AES-256-GCM encrypt/decrypt for nationalId
│   ├── audit/
│   │   ├── audit.actions.ts       # closed enum of audit action names
│   │   └── audit.service.ts       # deny(), recordSensitiveRead(); writes via RPC
│   ├── cases/                     # service, repo, dto, state-machine.ts
│   ├── documents/                 # service, storage.adapter.ts, file-inspector.ts (magic bytes),
│   │                              # scanner.port.ts
│   ├── admin/                     # users, assignment, break-glass, audit query
│   └── db/database.types.ts       # generated by `supabase gen types typescript`
├── src/lib/api-client.ts          # browser API client (same-origin fetch to /api)
supabase/
├── config.toml                    # Auth (sign-up off, JWT expiry, session limits, rate limits), Storage
├── migrations/                    # tables, RLS policies, column grants, RPC functions, audit triggers
└── seed.sql                       # schema-level seed only; synthetic data via `npm run db:seed`
packages/policy                    # can(user, action, resource, ctx)
packages/schemas                   # Zod request/response schemas
tests/security                     # attack suite AC-01..AC-24
```

## 5. Request pipeline (order is mandatory)

Stages 1–2 run in `proxy.ts`. Stages 3–12 run inside `defineRoute()`; a route handler cannot skip or reorder them.

| # | Stage | Responsibility | On failure |
|---|---|---|---|
| 1 | Request ID | Generate UUID, attach to logs and `X-Request-Id` response header | — |
| 2 | Security headers & session refresh | CSP (nonce, no inline script), HSTS, nosniff, `frame-ancestors 'none'`; refresh Supabase cookies. **No CORS headers are ever emitted** — the API is same-origin only. **No authorization here.** | Blocked by browser |
| 3 | Body limits | JSON ≤ 100 KB; multipart only on upload route, ≤ 10 MB (checked from `Content-Length` and while reading) | 413 `PAYLOAD_TOO_LARGE` |
| 4 | Rate limiting | Route-specific limiter ([09](09-security-approach.md#4-rate-limits)) | 429 `RATE_LIMITED` |
| 5 | Authentication | `supabase.auth.getUser()` (verified by Supabase Auth) → load `profiles` row → require `is_active` → `user` | 401 `UNAUTHENTICATED` |
| 6 | CSRF / Origin | For POST/PATCH/PUT/DELETE: `Origin` must equal `APP_ORIGIN` | 403 `FORBIDDEN` |
| 7 | Validation | Zod strict parse of params, query, body; unknown keys rejected | 400 `VALIDATION_FAILED` |
| 8 | Authorization | Service loads resource with the **user client** (RLS), calls `can()`; deny → audit `ACCESS_DENIED` | 404 or 403 |
| 9 | Business rules | State machine, file checks, assignment rules | 409 / 415 |
| 10 | Persistence + audit | One Postgres RPC call (service client) performs the change **and** the audit insert in one transaction | 500, nothing committed |
| 11 | Response DTO | Role-specific view, masking applied, never raw rows | — |
| 12 | Error handler | Map to error contract; log redacted error + requestId; no stack, SQL, `details` or `hint` in body | 500 `INTERNAL` |

Route handlers declare `export const runtime = "nodejs"` (Node `crypto` and pino are required) and `export const dynamic = "force-dynamic"` (responses are never statically cached).

## 6. Frontend architecture (`apps/web`, UI)

- One API client calling same-origin `/api/*` with `credentials: 'same-origin'`; **no tokens in localStorage/sessionStorage**, and **no Supabase client in the browser**.
- `/api/me` loaded once → route guards by role (usability only; the API enforces). Server Components may call `getCurrentUser()` for guards only; they never import repositories or Supabase clients.
- **No Server Actions** (`"use server"` is rejected in CI); all mutations go through documented route handlers.
- Action buttons driven by `allowedActions` returned by the API — the UI never re-implements policy.
- Sensitive values arrive masked; reveal is an explicit API call with a reason.
- Strict CSP; **no `NEXT_PUBLIC_*` variables are needed** (the API is same-origin and the browser never talks to Supabase); production source maps off.

Details: [team/frontend-engineer.md](team/frontend-engineer.md)

## 7. Environments

| Environment | Data | Secrets | Who has access |
|---|---|---|---|
| Local | Synthetic seed | `.env.local` from `.env.example`; local keys from `supabase status` | Developer |
| CI / test | Synthetic fixtures generated per run on a fresh `supabase start` stack | Generated per run; no real secrets | GitHub Actions (read-only token) |
| Production (hypothetical) | Real | Secret manager only; separate Supabase project | Nobody standing; break-glass only |

Production data is **never** copied to lower environments. Each environment uses its own Supabase project and keys.
