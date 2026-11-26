# 09 — Security Approach (Technical Specification)

> **Week 2 status:** the case workflow and admin break-glass described here are **retired** ([10 §2](10-api-contract.md#2-retired-endpoints), ADR-006, ADR-007). The patterns (policy, 404/403, scoped queries, DTOs, audit, files) still apply; current endpoints and roles are in [healthcare/](healthcare/README.md). Keep this document as the Week 1 baseline.

## 1. Error contract

```json
{ "error": { "code": "NOT_FOUND", "message": "Resource not found", "requestId": "7f0c…" } }
```

`VALIDATION_FAILED` adds `"fields": [{ "path": "phone", "issue": "invalid_format" }]` — **never echo submitted values**.

| HTTP | code | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Schema parse failed or unknown fields present |
| 401 | `UNAUTHENTICATED` | No / expired / revoked session, or user deactivated |
| 403 | `FORBIDDEN` | User can see the resource but may not perform this action; failed Origin check |
| 404 | `NOT_FOUND` | Resource does not exist **or** the user may not see it (indistinguishable by design) |
| 409 | `INVALID_TRANSITION` | Role allowed but current status does not permit the change; file count exceeded |
| 413 | `PAYLOAD_TOO_LARGE` | Body or file too large |
| 415 | `UNSUPPORTED_MEDIA` | File type check failed |
| 429 | `RATE_LIMITED` | Limiter exceeded; `Retry-After` set |
| 500 | `INTERNAL` | Anything unexpected; details only in redacted server log |

## 2. Sessions and passwords

| Item | Specification |
|---|---|
| Session token | 32 bytes from CSPRNG; DB stores SHA-256(token) only |
| Cookie | `sf_session`; HttpOnly; Secure (all non-local envs); SameSite=Lax; Path=/ |
| Lifetime | Idle timeout 30 min; absolute 8 h |
| Invalidation | On logout; **all** sessions on role change, deactivation or password change |
| CSRF | SameSite=Lax + `Origin` must equal `APP_ORIGIN` on POST/PATCH/PUT/DELETE (checked in `withApi()`); no Server Actions in Week 1 |
| Passwords | Argon2id (OWASP minimum: m = 19 MiB, t = 2, p = 1); length 12–128; reject common passwords |
| Login responses | One generic message for any failure; similar timing for unknown email |
| Registration | No user enumeration (generic response if email already exists) |

## 3. Field encryption (national ID)

- AES-256-GCM via Node `crypto`; 32-byte key from `FIELD_ENCRYPTION_KEY` (base64).
- Fresh 12-byte random IV per value; stored as `v1:<iv>:<ciphertext>:<tag>` (base64 parts) so keys can rotate by version.
- AAD = case ID → a ciphertext copied to another row fails to decrypt.
- `nationalIdLast4` stored separately, so masked views never decrypt.
- Decryption only inside `src/server/crypto/field-crypto.ts`, called only by the reveal service.

Decision record: [ADR-004](adr/ADR-004-field-encryption.md)

## 4. Rate limits

| Endpoint | Limit | Key |
|---|---|---|
| `POST /api/auth/login` | 5 / min and 20 / hour | IP + email, and IP |
| `POST /api/auth/register` | 5 / hour | IP |
| `POST /api/cases/:id/reveal` | 10 / hour | User |
| `GET /api/documents/:id/download-url` | 30 / min | User |
| All other authenticated routes | 300 / min | User |

## 5. File upload and download

| Step | Control |
|---|---|
| 1. Authorise | Owner, and case in DRAFT or INFO_REQUESTED |
| 2. Limit | ≤ 10 MB per file, ≤ 5 files per case — enforced server-side |
| 3. Verify type | Extension allowlist (pdf, jpg, png) **and** magic bytes; client MIME header not trusted |
| 4. Sanitise | Original filename sanitised and stored separately; never used as key or path |
| 5. Store | Key `cases/{caseId}/{uuid}`; private bucket; SHA-256 recorded; strip EXIF (stretch) |
| 6. Scan | `ScannerPort` interface; PENDING → CLEAN before download allowed (stub in Week 1) |
| 7. Download | Authz → signed URL ≤ 60 s with `Content-Disposition: attachment` → audit |
| 8. Never | Public bucket, listing, serving uploads from the app origin, inline rendering of untrusted HTML/SVG |

Decision record: [ADR-003](adr/ADR-003-file-storage.md) · Checklist: [checklists/file-upload.md](checklists/file-upload.md)

## 6. Audit log

**Action catalogue (closed enum)**

```
AUTH_LOGIN_SUCCESS   AUTH_LOGIN_FAILURE    AUTH_LOGOUT          USER_REGISTERED
CASE_CREATED         CASE_UPDATED*         CASE_STATUS_CHANGED  CASE_ASSIGNED
FIELD_REVEALED       DOCUMENT_UPLOADED     DOCUMENT_UPLOAD_REJECTED
DOCUMENT_DOWNLOAD_URL_ISSUED               BREAK_GLASS_STARTED  BREAK_GLASS_ENDED
USER_ROLE_CHANGED    USER_DEACTIVATED      ACCESS_DENIED
* CASE_UPDATED records changed field NAMES, never old or new values
```

**Event shape:** `id, at, actorId, actorRole, action, resourceType, resourceId, outcome (ALLOW|DENY), reason?, ip, requestId`

**Rules**

- Written in the **same DB transaction** as the change it describes.
- Sensitive reads (reveal, download URL) **fail closed** if the audit write fails.
- `sf_app` has INSERT/SELECT only; no edit/delete API exists.
- Admin audit viewer highlights `BREAK_GLASS_*` and `ACCESS_DENIED`.

## 7. Application logging and redaction

| | Application logs | Audit log |
|---|---|---|
| Purpose | Debugging, operations | Accountability |
| Contains | requestId, method, route template, status, latency, userId, role, error code | Actor, action, resource, outcome, reason, IP, time |
| Must never contain | Passwords, tokens, cookies, PII, national IDs, document contents, request bodies, signed URLs | Sensitive field values |
| Integrity | Normal retention | Append-only |

- **Never log request or response bodies.** Log only the allowlisted fields above.
- pino `redact` as a safety net: `req.headers.cookie`, `req.headers.authorization`, `res.headers["set-cookie"]`, `*.password`, `*.nationalId`, `*.fullName`, `*.email`, `*.phone`, `*.address`, `*.dateOfBirth`, `*.token`, `*.url`.
- Errors: class, code and stack **server-side only**; Prisma errors wrapped so query parameters never appear.
- AC-13 seeds canary values and fails if any appear in captured logs.

Checklist: [checklists/logging.md](checklists/logging.md)

## 8. Configuration and secrets

| Variable | Class | Rule |
|---|---|---|
| `DATABASE_URL` | Secret | App user `sf_app` (least privilege) |
| `DATABASE_MIGRATOR_URL` | Secret | Migration job only, never the running app |
| `FIELD_ENCRYPTION_KEY` / `_VERSION` | Secret | 32 bytes base64; different per environment; never in DB |
| `S3_ENDPOINT` / `S3_BUCKET` | Config | Bucket must be private |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | Secret | Scoped to one bucket: put/get only |
| `APP_ORIGIN` | Config | Exact public origin used for the Origin check (UI and API are same-origin, so no CORS) |
| `COOKIE_SECURE` | Config | `true` in every non-local env |
| `NODE_ENV`, `PORT`, `LOG_LEVEL` | Config | Production refuses `LOG_LEVEL=debug` |
| `NEXT_PUBLIC_*` | Public | None needed in Week 1; anything with this prefix is shipped to the browser |

**Boot rule:** `src/server/config/env.ts` validates every variable; outside local dev the app **exits** if any secret is missing, too short, or equals a value from `.env.example`.

Rotation: [checklists/secret-rotation.md](checklists/secret-rotation.md)

## 9. Security headers

Set in `src/middleware.ts` (CSP with a per-request nonce) and `next.config` headers.


`Content-Security-Policy` (no inline script, `frame-ancestors 'none'`), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` on any response containing PII.

## 10. Production vs development data

- Dev and test use **synthetic data only**; copying production data to lower environments is prohibited.
- No standing production DB access; time-boxed break-glass with reason, logged and reviewed.
- In-app admin break-glass follows the same pattern (reason, 15-minute expiry, flagged in audit).
