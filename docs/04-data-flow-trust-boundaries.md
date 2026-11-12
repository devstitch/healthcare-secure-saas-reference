# 04 — Data-Flow Mapping & Trust Boundaries

**Author:** Principal Engineer · **Implemented by:** Backend Engineer, Frontend Engineer · **Tested by:** QA Lead

A **trust boundary** is any point where data moves between components with different levels of trust. Every crossing needs a control. QA Lead derives test cases directly from the *Control* column in each flow.

## Trust boundaries

| ID | Boundary | What crosses it | Threats | Controls |
|---|---|---|---|---|
| **TB1→TB2** | Browser → Next.js route handlers (`/api/*`) | Credentials, PII, files, IDs | Spoofing, IDOR, tampering, injection, CSRF, brute force | TLS; HttpOnly/Secure/SameSite cookies; Origin check; strict schemas; rate limits; server-side authz on every request (in `defineRoute()`, never only in `proxy.ts`) |
| **TB2→TB3** | Server → Supabase Auth | Credentials, tokens | Credential stuffing, token replay, stale role | `getUser()` verified per request; role/`is_active` from `profiles`, never `user_metadata`; sessions revoked on role change/deactivation |
| **TB2→TB3** | Server → Supabase Postgres | Queries with PII | Injection, over-broad queries, secret-key leak | supabase-js/PostgREST parameterisation; owner/assignee-scoped queries; RLS + column grants on the user client; writes only via RPCs executable by `service_role`; secret key server-only; TLS |
| **TB2→TB3** | Server → Supabase Storage | Document bytes, keys | Public bucket, guessable keys, leaked URLs | Private bucket; no `storage.objects` policies for users; random keys; signed URLs ≤ 60 s |
| **TB1→TB3** | Browser → Supabase APIs **directly** (user replays own token) | User's own access token | Bypassing route handlers, masking and audit | No Supabase client or keys in the bundle; RLS on every table; no sensitive-column grants; no write grants; no storage policies; Supabase Auth rate limits (AC-23) |
| **TB2→TB4** | API → vendors | Notifications, (later) AI prompts | Over-sharing, vendor breach | Minimisation; redaction before sending; vendor in [02](02-responsibility-matrix.md) |
| **CI→env** | Pipeline → environments | Code, secrets | Secret leakage, supply-chain attack | Secret scanning; actions pinned to SHA; read-only tokens; no prod secrets in CI |

## Where each data class may exist

| Data class | Browser | Server memory | App logs | Postgres | Object storage | Third parties |
|---|---|---|---|---|---|---|
| Secret | Session cookies only (HttpOnly) | Yes | **Never** | Managed by Supabase Auth (`auth` schema) | — | **Never** |
| Sensitive | Masked; revealed value briefly | Yes | **Never** | Encrypted | Private objects | Never (Week 2: redacted only) |
| PII | Role-specific view | Yes | **Never** (IDs only) | Plain | — | Minimised |
| Internal | Staff views | Yes | IDs, codes | Plain | — | No |

---

## DF-1 · Register and log in

```mermaid
sequenceDiagram
  participant B as Browser (TB1)
  participant A as Route handler (TB2)
  participant U as Supabase Auth (TB3)
  participant D as Postgres (TB3)
  B->>A: POST /api/auth/login {email, password}
  Note over A: rate limit · Origin check · Zod
  A->>U: signInWithPassword (server-side client)
  U-->>A: session (access + refresh token) or generic failure
  A->>D: load profiles row → require is_active
  A->>D: rpc audit AUTH_LOGIN_SUCCESS / FAILURE
  A-->>B: Set-Cookie sb-…-auth-token (HttpOnly; Secure; SameSite=Lax)
```

| # | Step | Boundary | Data | Control |
|---|---|---|---|---|
| 1 | Browser posts email + password | TB1→TB2 | PII, Secret | TLS; Origin check; login rate limit; Zod (email, password 12–72) |
| 2 | Server calls Supabase Auth `signInWithPassword` | TB2→TB3 | Secret | Same generic error for any failure (unknown email, wrong password, inactive profile); Auth-side rate limit as second layer |
| 3 | Supabase Auth issues access JWT (15 min) + rotating refresh token | TB3→TB2 | Secret | Tokens never logged, never in a response body |
| 4 | `@supabase/ssr` sets auth cookies | TB2→TB1 | Secret | HttpOnly; Secure; SameSite=Lax; Path=/ — readable by no JavaScript |
| 5 | Audit login success / failure | TB2→TB3 | Internal | On failure, no raw email in audit (user ID if known) |

## DF-2 · Customer creates and submits a case

| # | Step | Boundary | Data | Control |
|---|---|---|---|---|
| 1 | `POST /cases` with personal details | TB1→TB2 | PII, Sensitive | Auth; strict schema; `ownerId` from session only |
| 2 | Encrypt `nationalId`, extract last-4 | TB2 | Sensitive | AES-256-GCM, AAD = caseId; plaintext never leaves the service |
| 3 | RPC inserts case + `CASE_CREATED` in one transaction | TB2→TB3 | PII | Service client; RPC executable by `service_role` only; audit stores field names only, never values |
| 4 | Return customer view DTO | TB2→TB1 | PII | `nationalId` masked; `allowedActions` included |
| 5 | `POST /cases/:id/transitions {to: SUBMITTED}` | TB1→TB2 | Internal | `loadAuthorizedCase`; state machine; ≥ 1 document; audit |

## DF-3 · Document upload

| # | Step | Boundary | Data | Control |
|---|---|---|---|---|
| 1 | Multipart upload to `/cases/:id/documents` | TB1→TB2 | Sensitive | Auth; owner + editable status; 10 MB / 5 files limits |
| 2 | Inspect bytes in memory | TB2 | Sensitive | Magic bytes must match pdf/jpg/png; filename sanitised; SHA-256 |
| 3 | Upload object with random key (service client) | TB2→TB3 | Sensitive | Private Supabase Storage bucket; key `cases/{caseId}/{uuid}`; no user input in key; content type set from magic bytes |
| 4 | RPC inserts document row + audit, `scanStatus` PENDING → CLEAN (stub) | TB2→TB3 | Internal | Download blocked until CLEAN; object deleted if the RPC fails |
| 5 | Audit `DOCUMENT_UPLOADED` / `_REJECTED` | TB2→TB3 | Internal | Reason code only; never contents or original name |

## DF-4 · Document download

```mermaid
sequenceDiagram
  participant B as Browser (TB1)
  participant A as Route handler (TB2)
  participant D as Postgres (TB3)
  participant S as Supabase Storage (TB3)
  B->>A: GET /api/documents/:id/download-url
  A->>D: load document → case (user client, RLS)
  A->>A: can(user, "document:download", case)?
  alt denied
    A->>D: audit ACCESS_DENIED
    A-->>B: 404 / 403
  else allowed
    A->>D: audit DOCUMENT_DOWNLOAD_URL_ISSUED
    A-->>B: {url (≤ 60 s, attachment)}
    B->>S: GET signed URL
    S-->>B: file
  end
```

| # | Step | Boundary | Data | Control |
|---|---|---|---|---|
| 1 | `GET /documents/:id/download-url` | TB1→TB2 | Internal | Auth; load document → its case → `can(document:download)` |
| 2 | Sign URL: `createSignedUrl(key, 60, { download: true })` | TB2→TB3 | Secret | Secret key never reaches the browser; URL never logged; served from the Supabase origin, not the app origin |
| 3 | Audit URL issued | TB2→TB3 | Internal | Actor + document ID |
| 4 | Browser fetches directly from storage | TB1→TB3 | Sensitive | Signature + expiry enforced by storage; bucket not listable |

## DF-5 · Reveal national ID

| # | Step | Boundary | Data | Control |
|---|---|---|---|---|
| 1 | `POST /cases/:id/reveal {field, reason}` | TB1→TB2 | Internal | Auth; reveal rate limit; reason 10–300 chars |
| 2 | Authorise: assignee, or admin with active break-glass | TB2 | — | Customer gets last-4 only; others 404/403 |
| 3 | Write `FIELD_REVEALED` with reason | TB2→TB3 | Internal | **Fail closed:** if audit write fails, value is not returned |
| 4 | Read `national_id_enc` (service client), decrypt and return value once | TB2→TB1 | Sensitive | Column not granted to `authenticated`; `Cache-Control: no-store`; value never logged |

## DF-6 · Admin break-glass

| # | Step | Boundary | Data | Control |
|---|---|---|---|---|
| 1 | `POST /admin/break-glass {caseId, reason}` | TB1→TB2 | Internal | Admin role; reason 20–500 chars; one active grant per case |
| 2 | Store grant with 15-minute expiry | TB2→TB3 | Internal | Policy checks for an active grant on admin reveal/download |
| 3 | Audit `BREAK_GLASS_STARTED` (flagged) | TB2→TB3 | Internal | Highlighted in audit viewer; `BREAK_GLASS_ENDED` on expiry |

## Data-flow review checklist (for any new feature)

- [ ] Which boundaries does the new flow cross?
- [ ] What data class crosses each boundary?
- [ ] Which control applies at each crossing, and where is it in code?
- [ ] Which test proves it?
- [ ] Does any new data go to logs, a vendor or the browser that did not before?
