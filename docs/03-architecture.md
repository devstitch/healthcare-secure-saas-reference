# 03 — Architecture

**Author:** Principal Engineer · **Status:** Approved for implementation
**Audience:** Backend Engineer (backend API), Frontend Engineer (frontend), QA Lead (test design)

> This document, together with [04](04-data-flow-trust-boundaries.md), [05](05-threat-model.md), [06](06-access-control.md), [09](09-security-approach.md), [10](10-api-contract.md) and [11](11-backend-implementation-rules.md), is the **implementation contract**. Backend Engineer builds the API exactly to it; Frontend Engineer builds the UI against the API contract; QA Lead tests against it. Any deviation needs a short ADR in [adr/](adr/) and Principal Engineer's approval before merge.

## 1. Principles

1. **Nothing from the browser is trusted.** All authentication, authorization and validation happen in the API.
2. **One place for authorization.** Every decision goes through `packages/policy` — no ad-hoc role checks.
3. **Deny by default.** A route is authenticated unless explicitly on the public allowlist; a field is hidden unless a view includes it.
4. **Least privilege everywhere** — users, team members, admins, the DB user, the storage credentials and CI tokens.
5. **Classification drives handling.** The field register in [01](01-data-classification.md) decides masking, encryption and logging.
6. **Every control has a test that fails if the control is removed.**

## 2. System overview

```mermaid
flowchart LR
  subgraph TB1["TB1 · Untrusted client"]
    B["Browser<br/>Next.js · Customer / Team / Admin"]
  end
  subgraph TB2["TB2 · Application (trusted)"]
    API["API service<br/>authn · validation · policy · audit"]
    POL["Policy module<br/>can(user, action, resource)"]
    LOG["Logger<br/>redaction · no PII"]
    CFG["Secrets / config<br/>validated at boot"]
  end
  subgraph TB3["TB3 · Data stores"]
    DB[("PostgreSQL<br/>users · cases · audit")]
    S3[("Object storage<br/>MinIO / S3 · private")]
  end
  subgraph TB4["TB4 · Third parties"]
    V["Email / AI vendor<br/>(Week 2+, stubbed)"]
  end
  B -- "HTTPS + session cookie" --> API
  API --> POL
  API --> LOG
  CFG -. env .-> API
  API -- "TLS · scoped SQL (sf_app)" --> DB
  API -- "sign URL (≤ 60 s)" --> S3
  API -- "redacted data only" --> V
  B -. "direct download via signed URL<br/>(issued only after authz)" .-> S3
```

## 3. Technology stack

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript end to end | One language for the whole team; shared validation types |
| Frontend | Next.js (App Router) | Familiar; easy permission-aware UI |
| Backend | NestJS or Express REST API (separate service) | Makes the browser→server trust boundary explicit |
| Validation | Zod schemas in `packages/schemas` | Single source of truth; strict parsing rejects unknown keys |
| Database | PostgreSQL + Prisma | Parameterised queries, migrations, optional Row-Level Security |
| File storage | MinIO locally (S3-compatible) | Same code path as AWS S3 |
| Auth | Proven session library + Argon2id | No hand-rolled crypto |
| Logging | pino with redact paths | Structured logs with built-in redaction |
| Tests | Vitest/Jest, Supertest, Playwright | Unit, API attack tests, UI checks |
| Local run | Docker Compose | One-command start for reviewers |
| CI | GitHub Actions | Free CodeQL and secret scanning on public repos |

Decision record: [ADR-001](adr/ADR-001-stack.md)

## 4. Backend module layout (`apps/api`)

Each module has a **controller** (HTTP only), **service** (business rules + authorization), **repository** (DB access only) and **DTOs**. Controllers never touch Prisma; repositories never make authorization decisions.

```
apps/api/src/
├── main.ts                    # bootstrap: config check → middleware pipeline → routes
├── config/env.schema.ts       # Zod schema for ALL env vars; app exits if invalid
├── common/
│   ├── request-id.ts          # X-Request-Id generate/propagate
│   ├── security-headers.ts    # helmet-style headers, CORS allowlist
│   ├── csrf.ts                # Origin check on state-changing requests
│   ├── rate-limit.ts          # named limiters (login, reveal, download …)
│   ├── validate.ts            # validate(schema) middleware, strict parsing
│   ├── errors.ts              # AppError types + global error handler
│   └── logger.ts              # pino + redact paths, no request bodies
├── auth/                      # register, login, logout, session middleware
│   ├── password.ts            # Argon2id hash/verify
│   └── session.repo.ts        # stores SHA-256(token), never the token
├── policy/authorize.ts        # loadAuthorizedCase(), requireRole() — wraps packages/policy
├── crypto/field-crypto.ts     # AES-256-GCM encrypt/decrypt for nationalId
├── audit/
│   ├── audit.actions.ts       # closed enum of audit action names
│   └── audit.service.ts       # write(), deny(); same transaction as the change
├── cases/                     # controller, service, repo, dto, state-machine.ts
├── documents/                 # controller, service, storage.adapter.ts,
│                              # file-inspector.ts (magic bytes), scanner.port.ts
├── admin/                     # users, assignment, break-glass, audit query
└── db/prisma.ts               # client + withUserContext() for RLS
```

## 5. Request pipeline (order is mandatory)

| # | Stage | Responsibility | On failure |
|---|---|---|---|
| 1 | Request ID | Generate UUID, attach to logs and `X-Request-Id` response header | — |
| 2 | Security headers & CORS | CSP, HSTS, nosniff, `frame-ancestors 'none'`; CORS only for `CORS_ORIGINS`, credentials true | Blocked by browser |
| 3 | Body limits | JSON ≤ 100 KB; multipart only on upload route, ≤ 10 MB | 413 `PAYLOAD_TOO_LARGE` |
| 4 | Rate limiting | Route-specific limiter ([09](09-security-approach.md#rate-limits)) | 429 `RATE_LIMITED` |
| 5 | Authentication | Cookie → SHA-256 → session lookup → expiry + `user.isActive` → `req.user` | 401 `UNAUTHENTICATED` |
| 6 | CSRF / Origin | For POST/PATCH/PUT/DELETE: `Origin` must be in `CORS_ORIGINS` | 403 `FORBIDDEN` |
| 7 | Validation | Zod strict parse of params, query, body; unknown keys rejected | 400 `VALIDATION_FAILED` |
| 8 | Authorization | Service loads resource, calls `can()`; deny → audit `ACCESS_DENIED` | 404 or 403 |
| 9 | Business rules | State machine, file checks, assignment rules | 409 / 415 |
| 10 | Persistence + audit | Change and audit event in **one DB transaction** | 500, nothing committed |
| 11 | Response DTO | Role-specific view, masking applied, never raw rows | — |
| 12 | Error handler | Map to error contract; log redacted error + requestId; no stack in body | 500 `INTERNAL` |

## 6. Frontend architecture (`apps/web`)

- One API client using `credentials: 'include'`; **no tokens in localStorage/sessionStorage**.
- `/me` loaded once → route guards by role (usability only; the API enforces).
- Action buttons driven by `allowedActions` returned by the API — the UI never re-implements policy.
- Sensitive values arrive masked; reveal is an explicit API call with a reason.
- Strict CSP, only `NEXT_PUBLIC_*` config, production source maps off.

Details: [team/frontend-engineer.md](team/frontend-engineer.md)

## 7. Environments

| Environment | Data | Secrets | Who has access |
|---|---|---|---|
| Local | Synthetic seed | `.env` from `.env.example` | Developer |
| CI / test | Synthetic fixtures generated per run | Generated per run; no real secrets | GitHub Actions (read-only token) |
| Production (hypothetical) | Real | Secret manager only | Nobody standing; break-glass only |

Production data is **never** copied to lower environments.
