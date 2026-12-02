# 10 — API Contract (index), Platform Endpoints & Data Model

**The API contract has two parts.** An endpoint may exist only if it is listed in **this file (platform endpoints, §1)** or in **[healthcare/13-api-data-model.md](healthcare/13-api-data-model.md) (healthcare endpoints)**. Every endpoint needs a schema in `src/shared/schemas`, a policy action, an audit action (if it changes state or reads sensitive data or PHI), and at least one attack test.

Week 1's case workflow and admin break-glass were **retired in Week 2** (§2). Their history is in the `v0.1.0-week1` tag.

## 1. Platform endpoints (current)

| Method & path | Purpose | Authorization | Audit |
|---|---|---|---|
| `POST /api/auth/register` | Create a patient account | Public, rate-limited | `USER_REGISTERED` |
| `POST /api/auth/login` | Start session (MFA challenge follows for workforce) | Public, rate-limited | `AUTH_LOGIN_*` |
| `POST /api/auth/logout` | End session | Authenticated | `AUTH_LOGOUT` |
| `POST /api/auth/mfa/enroll` · `/verify` · `/challenge` | TOTP enrolment and login challenge | Pre-MFA session | `MFA_*` |
| `POST /api/auth/mfa/skip` | **Local/demo only** — mark session MFA-complete without TOTP (404 in production) | Pre-MFA session | — |
| `POST /api/auth/step-up` | Re-authenticate for sensitive admin actions | Workforce | `STEP_UP_SUCCESS` |
| `GET /api/me` | Current user: id, role, display name, idle timeout | Authenticated | — |
| `GET /api/admin/users` | List users (no hashes, MFA status only) | Admin | — |
| `PATCH /api/admin/users/:id` | Change role / deactivate (step-up, target ≠ self) | Admin | `USER_ROLE_CHANGED` / `USER_DEACTIVATED` |
| `POST /api/admin/users/:id/mfa-reset` | Reset MFA (step-up) | Admin | `MFA_RESET` |
| `GET /api/admin/audit` | **Security events only** (logins, MFA, role changes) — no PHI access events | Admin | — |
| `GET /api/health` | Liveness | Public | — |

Healthcare endpoints (patients, appointments, intakes, notes, documents, AI summary, emergency access, privacy-officer tools, care team, legal hold) are in [healthcare/13 §1](healthcare/13-api-data-model.md).

## 2. Retired endpoints

These must **not** exist in the codebase. A route found for any of them is a finding in review.

| Retired (Week 1) | Replaced by | Decision |
|---|---|---|
| `GET/POST /api/cases`, `GET/PATCH /api/cases/:id` | `/api/intakes/*`, `/api/patients/*` | [ADR-006](adr/ADR-006-healthcare-domain-model.md) |
| `POST /api/cases/:id/transitions` | `/api/intakes/:id/submit`, `/review`, `/amend`; `/api/appointments/:id/transitions` | ADR-006 |
| `POST /api/cases/:id/reveal` | `POST /api/patients/:id/reveal-insurance` | ADR-006 |
| `POST /api/cases/:id/notes` | `POST /api/patients/:id/notes` (append-only) | ADR-006 |
| `POST/GET /api/cases/:id/documents` | `POST/GET /api/patients/:id/documents` | ADR-006 |
| `POST /api/admin/cases/:id/assign` | `POST /api/admin/care-team` | [ADR-007](adr/ADR-007-care-team-access-and-emergency.md) |
| `POST /api/admin/break-glass` | `POST /api/emergency-access` (clinicians only; admins have no clinical access) | ADR-007 |

## 3. Platform request schemas (`src/shared/schemas`, all `.strict()`)

```ts
Login       = { email: email(..254), password: str(12..128) }
Register    = Login
MfaVerify   = { code: /^\d{6}$/ } | { recoveryCode: str(10..20) }
StepUp      = { password: str(12..128), code: /^\d{6}$/ }
UpdateUser  = { role?: enum(Role), isActive?: bool }        // target != self, step-up required
Pagination  = { page: int ≥ 1, size: int 1..50 }
Path params = uuid only
```

Healthcare schemas are defined with the endpoints in [healthcare/13](healthcare/13-api-data-model.md).

## 4. Response examples

```jsonc
// GET /api/me → 200
{ "id": "7a1d…", "role": "CLINICIAN", "displayName": "Clinician One", "idleTimeoutSeconds": 900 }

// GET /api/documents/:id/download-url → 200   (healthcare endpoint, shown for the URL shape)
{ "url": "https://storage…?X-Amz-Expires=60…", "expiresInSeconds": 60 }
```

## 5. State machines

The Week 1 case state machine is retired. Current state machines (appointment, intake) are in [healthcare/13 §2](healthcare/13-api-data-model.md). Implement each as a **pure function** over a transition table in `src/server/policy/transitions.ts`, with unit tests for every allowed and every disallowed pair. Wrong role → 403; right role, wrong status → 409.

## 6. Platform data model

```prisma
model User {
  id                 String   @id @default(uuid())
  email              String   @unique            // PII, lower-cased
  passwordHash       String                      // Secret (Argon2id)
  role               Role                        // PATIENT | FRONT_DESK | CLINICIAN | ADMIN | PRIVACY_OFFICER
  displayName        String
  isActive           Boolean  @default(true)
  mfaSecretEnc       String?                     // Secret, field-encrypted
  mfaEnabledAt       DateTime?
  recoveryCodeHashes String[]
  createdAt          DateTime @default(now())
  lastLoginAt        DateTime?
}

model Session {
  id             String   @id @default(uuid())
  userId         String
  tokenHash      String   @unique                // SHA-256(token)
  expiresAt      DateTime
  lastSeenAt     DateTime
  mfaCompletedAt DateTime?
  stepUpAt       DateTime?
  ip             String?
  userAgent      String?
}
```

`AuditEvent` (hash-chained) and all healthcare models are in [healthcare/13 §3](healthcare/13-api-data-model.md). Retired models: `Case`, `CaseNote`, `StatusChange` (case), `BreakGlassGrant`, `Document` (replaced by `ClinicalDocument`).
