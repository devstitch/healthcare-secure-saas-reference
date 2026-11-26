# 04 — Data-Flow Mapping & Trust Boundaries

> **Week 2 status:** the case workflow and admin break-glass described here are **retired** ([10 §2](10-api-contract.md#2-retired-endpoints), ADR-006, ADR-007). The patterns (policy, 404/403, scoped queries, DTOs, audit, files) still apply; current endpoints and roles are in [healthcare/](healthcare/README.md). Keep this document as the Week 1 baseline.

A **trust boundary** is any point where data moves between components with different levels of trust. Every crossing needs a control. QA derives test cases directly from the *Control* column in each flow.

## Trust boundaries

| ID | Boundary | What crosses it | Threats | Controls |
|---|---|---|---|---|
| **TB1→TB2** | Browser → Next.js server (Route Handlers, pages) | Credentials, PII, files, IDs | Spoofing, IDOR, tampering, injection, CSRF, brute force | TLS; HttpOnly/Secure/SameSite cookies; Origin check; strict schemas; rate limits; server-side authz on every request |
| **TB2→TB1** | Server Component → Client Component props | DTOs serialised into the page | Over-sharing (full rows, encrypted fields, internal notes) | DTO-only props, `server-only` imports, bundle check, R7/R13/R14 |
| **TB2→TB3** | Server → PostgreSQL | Queries with PII | SQL injection, over-broad queries, credential leak | ORM parameterisation; owner/assignee-scoped queries; least-privilege `sf_app`; optional RLS; TLS |
| **TB2→TB3** | Server → object storage | Document bytes, keys | Public bucket, guessable keys, leaked URLs | Private bucket; random keys; signed URLs ≤ 60 s; no list permission |
| **TB2→TB4** | Server → vendors | Notifications, (later) AI prompts | Over-sharing, vendor breach | Minimisation; redaction before sending; vendor in [02](02-responsibility-matrix.md) |
| **CI→env** | Pipeline → environments | Code, secrets | Secret leakage, supply-chain attack | Secret scanning; actions pinned to SHA; read-only tokens; no prod secrets in CI |

## Where each data class may exist

| Data class | Browser | Server memory | App logs | PostgreSQL | Object storage | Third parties |
|---|---|---|---|---|---|---|
| Secret | Session cookie only (HttpOnly) | Yes | **Never** | Hashes only | — | **Never** |
| Sensitive | Masked; revealed value briefly | Yes | **Never** | Encrypted | Private objects | Never (Week 2: redacted only) |
| PII | Role-specific view | Yes | **Never** (IDs only) | Plain | — | Minimised |
| Internal | Staff views | Yes | IDs, codes | Plain | — | No |

---

## DF-1 · Register and log in

```mermaid
sequenceDiagram
  participant B as Browser (TB1)
  participant A as Next.js server (TB2)
  participant D as PostgreSQL (TB3)
  B->>A: POST /api/auth/login {email, password}
  Note over A: rate limit · Origin check · Zod
  A->>D: find user by email
  A->>A: Argon2id verify (generic error on any failure)
  A->>D: insert session {SHA-256(token), expiresAt}
  A->>D: audit AUTH_LOGIN_SUCCESS / FAILURE
  A-->>B: Set-Cookie sf_session (HttpOnly; Secure; SameSite=Lax)
```

| # | Step | Boundary | Data | Control |
|---|---|---|---|---|
| 1 | Browser posts email + password | TB1→TB2 | PII, Secret | TLS; Origin check; login rate limit; Zod (email, password 12–128) |
| 2 | Look up user, verify Argon2id hash | TB2→TB3 | Secret | Same generic error and similar timing for unknown email / wrong password |
| 3 | Create session: random 32 bytes, store SHA-256 | TB2→TB3 | Secret | Rotate session on login; token never logged |
| 4 | Set cookie `sf_session` | TB2→TB1 | Secret | HttpOnly; Secure; SameSite=Lax; Path=/; token not in body |
| 5 | Audit login success / failure | TB2→TB3 | Internal | On failure, no raw email in audit (user ID if known) |

## DF-2 · Customer creates and submits a case

| # | Step | Boundary | Data | Control |
|---|---|---|---|---|
| 1 | `POST /api/cases` with personal details | TB1→TB2 | PII, Sensitive | Auth; strict schema; `ownerId` from session only |
| 2 | Encrypt `nationalId`, extract last-4 | TB2 | Sensitive | AES-256-GCM, AAD = caseId; plaintext never leaves the service |
| 3 | Insert case + `CASE_CREATED` in one transaction | TB2→TB3 | PII | Audit stores field names only, never values |
| 4 | Return customer view DTO | TB2→TB1 | PII | `nationalId` masked; `allowedActions` included |
| 5 | `POST /api/cases/:id/transitions {to: SUBMITTED}` | TB1→TB2 | Internal | `loadAuthorizedCase`; state machine; ≥ 1 document; audit |

## DF-3 · Document upload

| # | Step | Boundary | Data | Control |
|---|---|---|---|---|
| 1 | Multipart upload to `/api/cases/:id/documents` | TB1→TB2 | Sensitive | Auth; owner + editable status; 10 MB / 5 files limits |
| 2 | Inspect bytes in memory | TB2 | Sensitive | Magic bytes must match pdf/jpg/png; filename sanitised; SHA-256 |
| 3 | PUT object with random key | TB2→TB3 | Sensitive | Private bucket; key `cases/{caseId}/{uuid}`; no user input in key |
| 4 | Insert document row, `scanStatus` PENDING → CLEAN (stub) | TB2→TB3 | Internal | Download blocked until CLEAN |
| 5 | Audit `DOCUMENT_UPLOADED` / `_REJECTED` | TB2→TB3 | Internal | Reason code only; never contents or original name |

## DF-4 · Document download

```mermaid
sequenceDiagram
  participant B as Browser (TB1)
  participant A as Next.js server (TB2)
  participant D as PostgreSQL (TB3)
  participant S as Object storage (TB3)
  B->>A: GET /api/documents/:id/download-url
  A->>D: load document → case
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
| 1 | `GET /api/documents/:id/download-url` | TB1→TB2 | Internal | Auth; load document → its case → `can(document:download)` |
| 2 | Sign URL (≤ 60 s, `Content-Disposition: attachment`) | TB2→TB3 | Secret | Storage credentials never reach the browser; URL never logged |
| 3 | Audit URL issued | TB2→TB3 | Internal | Actor + document ID |
| 4 | Browser fetches directly from storage | TB1→TB3 | Sensitive | Signature + expiry enforced by storage; bucket not listable |

## DF-5 · Reveal national ID

| # | Step | Boundary | Data | Control |
|---|---|---|---|---|
| 1 | `POST /api/cases/:id/reveal {field, reason}` | TB1→TB2 | Internal | Auth; reveal rate limit; reason 10–300 chars |
| 2 | Authorise: assignee, or admin with active break-glass | TB2 | — | Customer gets last-4 only; others 404/403 |
| 3 | Write `FIELD_REVEALED` with reason | TB2→TB3 | Internal | **Fail closed:** if audit write fails, value is not returned |
| 4 | Decrypt and return value once | TB2→TB1 | Sensitive | `Cache-Control: no-store`; value never logged |

## DF-6 · Admin break-glass

| # | Step | Boundary | Data | Control |
|---|---|---|---|---|
| 1 | `POST /api/admin/break-glass {caseId, reason}` | TB1→TB2 | Internal | Admin role; reason 20–500 chars; one active grant per case |
| 2 | Store grant with 15-minute expiry | TB2→TB3 | Internal | Policy checks for an active grant on admin reveal/download |
| 3 | Audit `BREAK_GLASS_STARTED` (flagged) | TB2→TB3 | Internal | Highlighted in audit viewer; `BREAK_GLASS_ENDED` on expiry |

## Data-flow review checklist (for any new feature)

- [ ] Which boundaries does the new flow cross?
- [ ] What data class crosses each boundary?
- [ ] Which control applies at each crossing, and where is it in code?
- [ ] Which test proves it?
- [ ] Does any new data go to logs, a vendor or the browser that did not before?
