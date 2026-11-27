# SecureFlow — Security Audit (2026-11-26)

- **Scope:** Authorized repo audit of `secureflow-reference` (healthcare Week 2). FIX_MODE was elevated after report to **fix confirmed Medium/Low code gaps** so controls match the contract.
- **Branch / commit:** `FrontendDevelop` @ `0924d56` (approx at audit start).
- **Stack:** Next.js App Router + TypeScript, Prisma + PostgreSQL, MinIO, Zod, withApi(), Argon2id, AES-256-GCM, Vitest/Playwright, Docker.
- **Roles:** PATIENT, FRONT_DESK, CLINICIAN, ADMIN, PRIVACY_OFFICER.
- **Tested:** Static code review, config/gitignore checks, `npm audit` (read-only), targeted unit tests after fixes. **No live write/brute-force/load tests** (production-safe rule).
- **Not tested live:** Staging IDOR probes that mutate data; Redis rate-limit under multi-instance; real S3 bucket ACLs.

---

## Khulasa / Summary

| Severity | Count (open after fixes) | Notes |
|----------|--------------------------|-------|
| Critical | 0 | — |
| High | 0* | *npm audit transitive (Prisma/zod; vitest criticals are dev-only) |
| Medium | 2 | In-memory rate limits; known build-time crypto key material |
| Low | 1 | Compose host ports / MinIO `:latest` (local) |
| Info | 2 | Dependency upgrade needs deliberate major bumps |

**Status:** Authz + limiter/CAS findings **Fixed**. Ops/deps remain. Follow-up from [Auth secrets audit](c4b265ef-d609-4cf7-b119-20066c564e45), [Authz/PHI audit](7d30fc77-ee7f-4b1a-8aed-712069f26a49), [API/AI/deps audit](6bd6207d-049a-494e-a86b-15a77a8cdca1).

| # | Title | Severity | Confidence | Area | Status |
|---|-------|----------|------------|------|--------|
| 1 | `linkUserId` bina PATIENT check | 🟠 Medium | Confirmed in code | D Authz | **Fixed** |
| 2 | Appointment `clinicianId` role check missing | 🟢 Low | Confirmed in code | D Authz | **Fixed** |
| 3 | `UpdateUser` PATIENT role allow | 🟢 Low | Confirmed in code | D Authz | **Fixed** |
| 4 | Admin `auth: true` + `/admin/care-team` next path | 🟢 Low | Confirmed in code | D / F4 | **Fixed** |
| 5 | Reveal / MFA verify·step-up·enroll / AI summarise wrong limiters | 🟠 Medium | Confirmed in code | B / H / K | **Fixed** |
| 6 | Appointment transition race (no CAS) | 🟠 Medium | Confirmed in code | H | **Fixed** |
| 7 | AI decision re-decide non-DRAFT | 🟢 Low | Confirmed in code | H / K | **Fixed** |
| 8 | npm audit high (prisma/effect/zod) | 🔴 High† | Confirmed live (audit) | L Deps | Open — ask before major bump |
| 9 | In-memory rate limit store | 🟠 Medium | Confirmed in code | B Auth | Open — shared store for HA |
| 10 | Dockerfile/CI known crypto placeholders | 🟠 Medium | Confirmed in code | A Secrets | Open — rotate if ever used live |
| 11 | Compose publishes DB/MinIO ports | 🟢 Low | Confirmed in code | M | Open (local) |

†Advisory severity from npm; exploitability against this app is limited / needs verification.

---

## Attack surface inventory

Auth model: `withApi({ auth })` → session cookie `sf_session` → MFA gate for workforce → optional `stepUp` → Origin check on mutating methods → Zod strict → service policy (`can` / `canHealth` / `loadAuthorizedPatient`).

| Method | Path | Auth guard | Notes |
|--------|------|------------|-------|
| GET | `/api/health` | public | Liveness |
| POST | `/api/auth/register` | public + register RL | Forces PATIENT |
| POST | `/api/auth/login` | public + login RL | Generic errors |
| POST | `/api/auth/logout` | any auth | |
| POST | `/api/auth/mfa/enroll` | auth + mfaChallenge RL | Workforce |
| POST | `/api/auth/mfa/verify` | auth + mfaChallenge RL | |
| POST | `/api/auth/mfa/challenge` | auth + mfaChallenge RL | |
| POST | `/api/auth/step-up` | auth | Admin sensitive |
| GET | `/api/me` | auth | |
| GET | `/api/me/patient` | PATIENT | |
| GET | `/api/me/access-report` | PATIENT | |
| POST | `/api/patients` | FRONT_DESK | Create + optional link |
| POST | `/api/patients/search` | FRONT_DESK \| CLINICIAN \| PRIVACY_OFFICER | POST body (no PHI in URL) |
| GET/PATCH | `/api/patients/[id]` | auth / FRONT_DESK\|PATIENT | Policy in service |
| GET | `/api/patients/[id]/chart` | CLINICIAN | Care-team/emergency |
| POST | `/api/patients/[id]/reveal-insurance` | FRONT_DESK | Audited |
| GET/POST | `/api/patients/[id]/documents` | auth / PATIENT\|FRONT_DESK\|CLINICIAN | |
| POST | `/api/patients/[id]/notes` | CLINICIAN | |
| GET/POST/PATCH… | `/api/appointments*` | role-gated | |
| POST/GET/PATCH… | `/api/intakes*` | role-gated | |
| POST | `/api/intakes/[id]/ai-summary` | CLINICIAN | BAA gate |
| POST | `/api/ai-summaries/[id]/decision` | CLINICIAN | |
| GET | `/api/documents/[id]/download-url` | auth + downloadUrl RL | Authz in service |
| GET | `/api/documents/[id]/view-url` | auth | |
| POST | `/api/documents/[id]/share\|unshare` | CLINICIAN | |
| POST | `/api/emergency-access` | CLINICIAN | |
| GET | `/api/admin/users` | **ADMIN** (tightened) | |
| PATCH | `/api/admin/users/[id]` | **ADMIN** + stepUp | |
| POST | `/api/admin/users/[id]/mfa-reset` | ADMIN | |
| GET/POST/DELETE | `/api/admin/care-team*` | ADMIN | |
| POST | `/api/admin/patients/[id]/legal-hold` | ADMIN \| PRIVACY_OFFICER | |
| GET | `/api/admin/audit` | **ADMIN** (tightened) | |
| GET | `/api/privacy/audit*` | PRIVACY_OFFICER | |
| GET | `/api/privacy/emergency-access*` | PRIVACY_OFFICER | |
| GET | `/api/privacy/patients/[id]/access-report` | PRIVACY_OFFICER | |
| — | `/api/cases/*`, `/api/admin/break-glass` | **RETIRED** | No route files |

**Pages:** `/`, `/login`, `/register`, `/mfa`, `/mfa/setup`, `/portal/*`, `/desk/*`, `/care/*`, `/admin/*`, `/privacy/*`, `/security`, `/legal/privacy`. Middleware: CSP nonce, nosniff, frame deny, HSTS on https, `no-store` on PHI workspaces.

---

## Findings (most severe first)

### 1. 🟠 Medium — `linkUserId` kisi bhi User.id se bind ho sakta tha

- **Where:** `src/server/services/patients.service.ts` (createPatient); schema `CreatePatient.linkUserId`
- **What:** Front desk patient create mein `linkUserId` seedha `Patient.userId` par likha ja raha tha — role / already-linked check nahi thi.
- **How:** FRONT_DESK authenticated POST `/api/patients` with `linkUserId` = kisi ADMIN/CLINICIAN UUID → us account ko portal `isSelf` mil sakta tha.
- **Impact:** Wrong account portal ownership / potential privilege confusion on that patient record.
- **Evidence:** create pehle `userId: body.linkUserId ?? null` without lookup.
- **Fix (applied):** Active `PATIENT` + not already linked; else `ValidationFailedError`.
- **Confidence:** Confirmed in code → **Fixed**
- **Status:** Fixed

### 2. 🟢 Low — Appointment `clinicianId` role verify nahi

- **Where:** `src/server/services/appointments.service.ts` create/update
- **What:** FK sirf `User` row ensure karti thi; `CLINICIAN` + active check missing (care-team assign ke paas check tha).
- **Impact:** Front desk non-clinician user ko schedule kar sakti thi (workflow abuse).
- **Fix (applied):** `must_be_active_clinician` validation.
- **Confidence:** Confirmed in code → **Fixed**
- **Status:** Fixed

### 3. 🟢 Low — Admin `UpdateUser` PATIENT role allow

- **Where:** `src/shared/schemas/case.ts` UpdateUser
- **What:** API workforce user ko `PATIENT` demote kar sakti thi; FH-02 UI workforce-only hai.
- **Fix (applied):** Enum se `PATIENT` hata diya; unit test updated.
- **Confidence:** Confirmed in code → **Fixed**
- **Status:** Fixed

### 4. 🟢 Low — Admin route role gate + care-team deep-link

- **Where:** `src/app/api/admin/users*/route.ts`, `admin/audit/route.ts`; `src/shared/security/safe-next-path.ts`
- **What:** Admin APIs `auth: true` par thi (service `can()` se ADMIN enforce); defence-in-depth kam. `safeNextPath` `/admin/care-team` allow nahi karti thi → login ke baad deep-link drop.
- **Fix (applied):** `auth: ["ADMIN"]`; allowlist mein `care-team`.
- **Confidence:** Confirmed in code → **Fixed**
- **Status:** Fixed

### 5. 🔴 High† — npm audit transitive advisories

- **Where:** `npm audit` → deepmerge-ts / effect via prisma; zod `<4.6.6`
- **What:** 5 high advisories; fixes breaking major bumps (`prisma@7`, `zod@4`).
- **Impact:** Mostly DoS / niche runtime; app-specific RCE not shown.
- **Fix:** Deliberate upgrade plan — **ask before** dependency upgrade (prompt rule).
- **Confidence:** Confirmed live (read-only audit)
- **Status:** Open

### 6. 🟠 Medium — In-memory rate limits

- **Where:** `src/server/http/rate-limit.ts` MemoryRateLimitStore
- **What:** Multi-instance / restart par limits reset; HA deploy mein bypassable.
- **Impact:** Login/MFA brute-force weaker under scale-out.
- **Fix:** Shared store (Redis) behind `RateLimitStore` — dependency ask required.
- **Confidence:** Confirmed in code
- **Status:** Open

### 7. 🟠 Medium — Known build/CI encryption key material

- **Where:** `Dockerfile` builder ENV; CI build helpers; `env.ts` only rejects `.env.example` placeholders
- **What:** Fixed base64 keyring/HMAC used for *build compile* — production validation unhein reject nahi karti.
- **Impact:** Agar koi live env inhi keys se chalaye → crypto attacker-known.
- **Fix:** Live keys rotate; optionally reject known build fingerprints in prod (Docker build strategy change ke sath).
- **Confidence:** Confirmed in code
- **Status:** Open — **Rotate now** if ever used outside build

### 8. 🟠 Medium — Reveal / MFA / AI limiters galat wire (follow-up)

- **Where:** reveal-insurance, mfa verify/enroll/step-up, intakes ai-summary routes; `rate-limit.ts`
- **What:** `reveal` limiter maujood tha lekin route `default` use karti thi; MFA verify/step-up/enroll 300/min; AI summarise bhi `default`.
- **Fix (applied):** `rateLimit: "reveal"` / `"mfaChallenge"` / new `"aiSummary"` (10/h); `withApi` user-keyed branch updated.
- **Status:** Fixed

### 9. 🟠 Medium — Appointment transition race

- **Where:** `transitionAppointment` in `appointments.service.ts`
- **Fix (applied):** `updateMany` CAS on `{ id, status, version }` → 409 `stale_version`.
- **Status:** Fixed

### 10. 🟢 Low — AI summary re-decide

- **Where:** `decideAiSummary`
- **Fix (applied):** Require `DRAFT`; CAS `updateMany` where status DRAFT.
- **Status:** Fixed

---

## Secrets & .env review

| Secret NAME | Where defined | Client? | Git history committed? | Strength / notes | Action |
|-------------|---------------|---------|------------------------|------------------|--------|
| `FIELD_ENCRYPTION_KEYRING` | env / Docker build | No | `.env` gitignored; example committed placeholders only | 32-byte keys required | OK locally; rotate if build keys ever live |
| `AUDIT_SEARCH_HMAC_KEY` | env | No | same | 32-byte base64 required | same |
| `DATABASE_URL` / `*_PASSWORD` | env | No | ignored | prod requires sslmode=verify-full | OK |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | env | No | ignored | placeholders rejected in prod | OK |
| `VENDOR_AI_API_KEY` | env | No | ignored | required when AI enabled | OK |
| `NEXT_PUBLIC_*` | optional API URL / login warning | Yes (public) | docs only | must not hold secrets | OK |
| Session token | CSPRNG in cookie | HttpOnly cookie | n/a | SHA-256 store | OK |

`.env` / `.env.local` gitignored (`git check-ignore`). No `.env` in current history scan of those paths. `.env.example` placeholders only.

---

## Checked and OK ✅

- **A** — Env Zod fail-closed in production (placeholders, COOKIE_SECURE, TLS URL, LOG_LEVEL); server-only secrets.
- **B** — Login generic fail + dummy Argon2 verify; Argon2id + password policy; workforce MFA gate in `withApi`; register forces PATIENT.
- **C** — `sf_session` HttpOnly SameSite=Lax; Secure via COOKIE_SECURE; logout/role change invalidates sessions.
- **D** — `canHealth` + care-team/emergency ABAC; admin/privacy clinical denial via DTOs; retired cases/break-glass routes absent.
- **E** — No `$queryRawUnsafe` string concat; tagged raw SQL; least-privilege DB grants in migrations.
- **F** — Zod `.strict()`; open-redirect allowlist; no `dangerouslySetInnerHTML` for clinical AI/notes.
- **G** — Magic-byte upload inspect; private MinIO; short-lived signed GET URLs; download rate limit.
- **I** — Origin === APP_ORIGIN on mutating methods; CSP nonce; security headers in middleware.
- **K** — AI BAA gate before decrypt/send; minimise + disclosure log; UI plain text.
- **M** — Dockerfile non-root `nextjs` user; no `.env` COPY; build secrets runtime-injected.
- **N** — Search via POST body; page titles PHI-free; check-bundle canaries; log redaction.

---

## Not applicable / not tested

- **H payments / money** — N/A (no payments).
- **B6 SMS OTP** — N/A.
- **B7 OAuth/SSO** — N/A.
- **J webhooks/cron** — N/A (no inbound payment webhooks / cron secret endpoints found).
- **O mobile app** — N/A (web SPA same-origin).
- **Live bucket LIST with public key** — skipped (no public deploy assumed; staging).
- **Write/brute-force proofs** — skipped (read-only rule).

---

## Fix plan

### Rotate now
- Agar Dockerfile/CI keyring ya `AUDIT_SEARCH_HMAC_KEY` kabhi real env mein use hue: **abhi rotate** + MFA secrets re-encrypt.

### Fix this week (done in this pass)
- [x] Validate `linkUserId` as active PATIENT, not already linked
- [x] Validate appointment `clinicianId` is active CLINICIAN
- [x] Remove PATIENT from `UpdateUser` role enum
- [x] Tighten admin list/audit/patch to `auth: ["ADMIN"]`
- [x] Allow `/admin/care-team` in `safeNextPath`
- [x] Wire `reveal` / `mfaChallenge` / `aiSummary` rate limits on the right routes
- [x] CAS appointment transitions; DRAFT-only AI decisions

### Hardening backlog
- Shared rate-limit store for multi-instance
- Planned Prisma 7 / Zod 4 upgrades after regression suite
- Optional: reject known build key fingerprints when `NODE_ENV=production` *and* not build-time
- Bind compose DB/MinIO to localhost / pin MinIO digest

### Deploy checklist
- Set real keyring/HMAC (never example or Dockerfile build values)
- `COOKIE_SECURE=true`, `DATABASE_URL` with `sslmode=verify-full`, HTTPS `S3_ENDPOINT`
- `TRUST_PROXY=true` only behind trusted ingress
- `VENDOR_AI_*` only with BAA + https adapter
- Run `npm run lint && npm run typecheck && npm test` (+ security/e2e as available)

---

## Is pass mein code changes

| File | Change |
|------|--------|
| `src/server/services/patients.service.ts` | `linkUserId` validation |
| `src/server/services/appointments.service.ts` | `clinicianId` validation |
| `src/shared/schemas/case.ts` | UpdateUser workforce-only roles |
| `src/app/api/admin/users/route.ts` | `auth: ["ADMIN"]` |
| `src/app/api/admin/users/[id]/route.ts` | `auth: ["ADMIN"]` |
| `src/app/api/admin/audit/route.ts` | `auth: ["ADMIN"]` |
| `src/shared/security/safe-next-path.ts` | allow `care-team` |
| `tests/unit/safe-next-path.test.ts` | care-team case |
| `tests/unit/j10-schemas-crypto.test.ts` | reject PATIENT role |
| `src/components/admin/AdminUsersPanel.tsx` | WorkforceRole typing after schema tighten |
| `src/server/http/rate-limit.ts` + `with-api.ts` | `aiSummary` limiter; wire user-keyed names |
| reveal / mfa verify·enroll / step-up / ai-summary routes | Correct `rateLimit` names |
| `appointments.service.ts` | Transition CAS on status+version |
| `ai-summary.service.ts` | DRAFT-only decide + CAS |
| `tests/integration/j7-rate-origin.test.ts` | J7-T3b aiSummary limiter |

**Verify:** unit path/schema tests · `j7-rate-origin` · `tsc --noEmit`
