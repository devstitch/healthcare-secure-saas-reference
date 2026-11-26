# 03 — Architecture

**Status:** Approved for implementation

> This document, together with [04](04-data-flow-trust-boundaries.md), [05](05-threat-model.md), [06](06-access-control.md), [09](09-security-approach.md), [10](10-api-contract.md) and [11](11-implementation-rules.md), is the **implementation contract**. Code must match it. Any deviation needs a short ADR in [adr/](adr/) and architecture-review approval before merge.

## 1. Principles

1. **Nothing from the browser is trusted.** Authentication, authorization and validation happen on the server.
2. **One place for authorization.** Every decision goes through `src/server/policy` — no ad-hoc role checks in route handlers, pages or components.
3. **Deny by default.** A route is authenticated unless explicitly public; a field is hidden unless a view includes it.
4. **Server code stays on the server.** Everything in `src/server/` imports `server-only`; secrets and Prisma never reach a Client Component.
5. **Least privilege everywhere** — users, team members, admins, the DB user, storage credentials and CI tokens.
6. **Classification drives handling.** The field register in [01](01-data-classification.md) decides masking, encryption and logging.
7. **Every control has a test that fails if the control is removed.**

## 2. System overview

SecureFlow is a **single Next.js application** (App Router). The same deployment serves the UI and the API (Route Handlers under `/api`). PostgreSQL and S3-compatible object storage are the only other services.

```mermaid
flowchart LR
  subgraph TB1["TB1 · Untrusted client (browser)"]
    CC["Client Components<br/>forms · reveal dialog · uploads"]
  end
  subgraph TB2["TB2 · Next.js server (trusted)"]
    MW["middleware.ts<br/>request ID · security headers · CSP"]
    RH["Route Handlers /api/*<br/>withApi(): authN · Origin · validation · rate limit"]
    SC["Server Components<br/>pages call src/server/queries"]
    SV["src/server<br/>policy · services · audit · logger · crypto · config"]
  end
  subgraph TB3["TB3 · Data stores"]
    DB[("PostgreSQL<br/>users · cases · audit")]
    S3[("Object storage<br/>MinIO / S3 · private")]
  end
  subgraph TB4["TB4 · Third parties"]
    V["Email / AI vendor<br/>(Week 2+, stubbed)"]
  end
  CC -- "fetch /api/* (same origin, cookie)" --> MW --> RH --> SV
  MW --> SC --> SV
  SC -- "DTO props only (TB2→TB1)" --> CC
  SV -- "TLS · scoped SQL (sf_app)" --> DB
  SV -- "sign URL (≤ 60 s)" --> S3
  SV -- "redacted data only" --> V
  CC -. "direct download via signed URL<br/>(issued only after authz)" .-> S3
```

Because UI and API share one origin, no CORS is needed. State-changing requests are still protected by an **Origin check** and `SameSite=Lax` cookies.

## 3. Technology stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript strict** — one app for UI and API | One codebase, one deployment, one language |
| API | Next.js **Route Handlers** under `src/app/api/**` wrapped by `withApi()` | Explicit, testable pipeline per request |
| Server-side reads for pages | `src/server/queries/*` called from Server Components | Same policy and DTOs as the API |
| Mutations | Route Handlers only (no Server Actions in Week 1) | One audited entry point per change |
| Validation | Zod schemas in `src/shared/schemas` | Shared by client hints and server enforcement |
| Database | PostgreSQL + Prisma | Parameterised queries, migrations, optional RLS |
| File storage | MinIO locally (S3-compatible) | Same code path as AWS S3 |
| Auth | Database sessions (hashed tokens) + Argon2id | No hand-rolled crypto; full control for learning |
| Logging | pino with redact paths (Node runtime) | Structured logs with built-in redaction |
| Tests | Vitest (unit/integration/security), Playwright (e2e) | One runner for server logic, real browser for UI |
| Local run | Docker Compose (app, Postgres, MinIO) | One-command start |
| CI | GitHub Actions | Free CodeQL and secret scanning on public repos |

All Route Handlers that touch the database, crypto or logging run on the **Node.js runtime** (`export const runtime = "nodejs"`). `middleware.ts` (Edge) only sets request IDs and headers; it never reads the database or makes authorization decisions.

Decision record: [ADR-001](adr/ADR-001-stack.md)

## 4. Project layout

```
secureflow/
├── src/
│   ├── middleware.ts                 # request ID, security headers, CSP nonce (no DB, no authz)
│   ├── app/
│   │   ├── (public)/login, register, mfa
│   │   ├── (patient)/portal/...      # Server Components → src/server/queries
│   │   ├── (frontdesk)/desk/...
│   │   ├── (clinician)/care/...
│   │   ├── (admin)/admin/...
│   │   ├── (privacy)/privacy/...
│   │   └── api/                      # Route Handlers — the only mutation entry points
│   │       ├── auth/{register,login,logout,step-up}/route.ts, auth/mfa/{enroll,verify,challenge}/route.ts
│   │       ├── me/route.ts, me/patient/route.ts, me/access-report/route.ts
│   │       ├── patients/...          # see docs/healthcare/13
│   │       ├── appointments/..., intakes/..., notes/..., documents/..., ai-summaries/...
│   │       ├── emergency-access/route.ts
│   │       ├── privacy/...           # audit, access reports, emergency review, verify
│   │       ├── admin/{users,users/[id],care-team,patients/[id]/legal-hold}/...
│   │       └── health/route.ts
│   ├── server/                       # import "server-only" in every file
│   │   ├── config/env.ts             # Zod-validated env; the only process.env reader
│   │   ├── http/with-api.ts          # pipeline wrapper for every Route Handler
│   │   ├── http/errors.ts            # AppError types + error contract
│   │   ├── http/rate-limit.ts        # named limiters
│   │   ├── auth/                     # password.ts, session.ts, mfa.ts, step-up.ts, get-session-user.ts
│   │   ├── policy/                   # can.ts, healthcare.ts, healthcare-context.ts, transitions.ts, authorize.ts
│   │   ├── crypto/field-crypto.ts    # AES-256-GCM with keyring and AAD
│   │   ├── audit/                    # actions.ts (closed enum), audit.ts (hash chain), disclosures.ts
│   │   ├── logging/logger.ts
│   │   ├── db/prisma.ts              # client + withUserContext()
│   │   ├── storage/                  # s3.ts, file-inspector.ts, scanner.ts
│   │   ├── vendors/                  # gateway.ts + adapters — the only outbound path for PHI
│   │   ├── services/                 # patients, appointments, intakes, documents, notes, emergency, admin
│   │   ├── repos/                    # DB access only
│   │   ├── dto/                      # role views + allowedActions (dto/healthcare/* per role)
│   │   └── queries/                  # read functions for Server Components (return DTOs, write audit)
│   ├── shared/
│   │   ├── schemas/                  # Zod schemas (safe for client and server)
│   │   └── types/                    # DTO types shared by server and UI (no runtime code)
│   ├── lib/                          # framework-neutral helpers safe on both sides (formatting, masking display); no secrets, no server-only imports
│   ├── client/                       # browser API client, error mapping, hooks
│   ├── components/                   # UI components (no server imports)
│   └── mocks/                        # MSW handlers for component tests and local UI work; never imported by production code
├── prisma/                           # schema.prisma, migrations, seed.ts
├── config/retention-policy.json
├── tests/
│   ├── unit/ · integration/          # server logic and Route Handlers
│   ├── security/                     # AC-01..AC-22, healthcare/ HC-01..HC-30
│   ├── web/                          # component tests (Vitest + React Testing Library + MSW)
│   └── e2e/                          # Playwright flows
├── scripts/                          # check-bundle.mjs, audit-verify.ts, audit-anchor.ts, retention.ts, document-integrity.ts, reencrypt.ts
└── docker-compose.yml
```

**Layer rules:** Route Handlers and Server Components → `services` / `queries` → `policy` + `repos` → Prisma. Pages and components never import Prisma or `repos`. Client Components never import anything from `src/server/`. `src/lib`, `src/shared` and `src/mocks` never import from `src/server/`; production code never imports `src/mocks`.

## 5. Request pipeline (`withApi()`, order is mandatory)

Every Route Handler is written as `export const POST = withApi({ auth, schema, rateLimit }, handler)`.

| # | Stage | Where | On failure |
|---|---|---|---|
| 1 | Request ID | `middleware.ts` (header `x-request-id`) | — |
| 2 | Security headers + CSP (nonce) | `middleware.ts` / `next.config` headers | Blocked by browser |
| 3 | Body limits | `withApi`: JSON ≤ 100 KB; multipart only on upload route, ≤ 10 MB | 413 `PAYLOAD_TOO_LARGE` |
| 4 | Rate limiting | `withApi` (named limiter) | 429 `RATE_LIMITED` |
| 5 | Authentication | `withApi`: cookie → SHA-256 → session → expiry + `user.isActive` | 401 `UNAUTHENTICATED` |
| 6 | Origin check | `withApi`: POST/PATCH/PUT/DELETE must have `Origin == APP_ORIGIN` | 403 `FORBIDDEN` |
| 7 | Validation | `withApi`: Zod strict parse of params, query, body | 400 `VALIDATION_FAILED` |
| 8 | Authorization | service: load resource → `can()`; deny → audit `ACCESS_DENIED` | 404 or 403 |
| 9 | Business rules | service: state machine, file checks, assignment rules | 409 / 415 |
| 10 | Persistence + audit | service: change and audit event in **one transaction** | 500, nothing committed |
| 11 | Response DTO | `dto/`: role view, masking, `allowedActions`, `Cache-Control: no-store` | — |
| 12 | Error handling | `withApi` catch: error contract + redacted log; no stack in body | 500 `INTERNAL` |

Server Components follow the same rules for reads: `getSessionUser()` (stages 5), then a `queries/*` function (stages 8 and 11). No query function returns anything except a DTO.

## 6. Server ↔ client boundary inside Next.js

Anything passed as props from a Server Component to a Client Component is **serialised and sent to the browser**. That makes the component boundary a trust boundary.

- Server Components receive DTOs from `queries/*` and pass DTOs (or less) to Client Components.
- Never pass Prisma objects, encrypted fields, internal notes (to customers) or config to Client Components.
- `src/server/**` files start with `import "server-only"`, so an accidental client import fails the build.
- Only `NEXT_PUBLIC_*` env values may be used in client code; Week 1 needs none.
- Sensitive values revealed by the API live only in Client Component state, briefly (see DF-5).

## 7. Frontend rules

- Browser data access via `src/client/api.ts` (same-origin `fetch`, cookies sent automatically); **no tokens in localStorage/sessionStorage**.
- Role-based page guards for usability; the server enforces access on every request.
- Action buttons driven by `allowedActions` from DTOs; the UI never re-implements policy.
- Strict CSP with nonces, `productionBrowserSourceMaps: false`, no `dangerouslySetInnerHTML` with user data.

## 8. Environments

| Environment | Data | Secrets | Who has access |
|---|---|---|---|
| Local | Synthetic seed | `.env` from `.env.example` | Developer |
| CI / test | Synthetic fixtures per run | Generated per run; no real secrets | GitHub Actions (read-only token) |
| Production (hypothetical) | Real | Secret manager only | Nobody standing; break-glass only |

Production data is **never** copied to lower environments.
