# 10 — API Contract, State Machine & Data Model

Every endpoint here needs: a schema in `src/shared/schemas`, a policy action, an audit action (if it changes state or reads sensitive data), and at least one attack test. **No endpoint exists unless it is listed here.**

## 1. Endpoints

| Method & path | Purpose | Authorization | Audit |
|---|---|---|---|
| `POST /api/auth/register` | Create customer account | Public, rate-limited | `USER_REGISTERED` |
| `POST /api/auth/login` | Start session | Public, rate-limited | `AUTH_LOGIN_*` |
| `POST /api/auth/logout` | End session | Authenticated | `AUTH_LOGOUT` |
| `GET /api/me` | Current user + role | Authenticated | — |
| `GET /api/cases` | List cases (paginated) | Scoped by role | — |
| `POST /api/cases` | Create draft | Customer | `CASE_CREATED` |
| `GET /api/cases/:id` | Case detail (role view) | `case:read` | — |
| `PATCH /api/cases/:id` | Edit fields | `case:update` | `CASE_UPDATED` |
| `POST /api/cases/:id/transitions` | Change status | State machine + role | `CASE_STATUS_CHANGED` |
| `POST /api/cases/:id/reveal` | Unmask a field | `case:reveal` (+ reason) | `FIELD_REVEALED` |
| `POST /api/cases/:id/notes` | Internal note | Team (assigned) / Admin | — |
| `POST /api/cases/:id/documents` | Upload | `document:upload` | `DOCUMENT_UPLOADED` / `_REJECTED` |
| `GET /api/cases/:id/documents` | List document metadata | `case:read` | — |
| `GET /api/documents/:id/download-url` | Short-lived signed URL | `document:download` | `DOCUMENT_DOWNLOAD_URL_ISSUED` |
| `POST /api/admin/cases/:id/assign` | Assign case | Admin | `CASE_ASSIGNED` |
| `POST /api/admin/break-glass` | Time-boxed elevated access | Admin + reason | `BREAK_GLASS_STARTED` |
| `GET /api/admin/users` | List users | Admin | — |
| `PATCH /api/admin/users/:id` | Change role / deactivate | Admin, target ≠ self | `USER_ROLE_CHANGED` / `USER_DEACTIVATED` |
| `GET /api/admin/audit` | Query audit log | Admin | — |
| `GET /api/health` | Liveness | Public | — |

## 2. Request schemas (`src/shared/schemas`, all `.strict()`)

```ts
CreateCase  = { fullName: str(2..100),
                dateOfBirth: date (past, age 18..120),
                phone: E.164,
                address: { line1: str(..120), city: str(..60), country: ISO-3166 alpha-2 },
                nationalId: /^[A-Z0-9-]{6,20}$/,
                reason: str(..1000) }
UpdateCase  = CreateCase.partial()          // no status, ownerId, assignedToId, role
Transition  = { to: enum(Status), reason?: str(10..500) }   // reason required for some transitions
Reveal      = { field: enum("nationalId","address","phone"), reason: str(10..300) }
Assign      = { assigneeId: uuid }          // must be an active TEAM user
BreakGlass  = { caseId: uuid, reason: str(20..500) }
UpdateUser  = { role?: enum(Role), isActive?: bool }        // target != self
Login       = { email: email(..254), password: str(12..128) }
Register    = Login
Pagination  = { page: int ≥ 1, size: int 1..50 }
Path params = uuid only
```

## 3. Response examples

```jsonc
// GET /api/cases/:id as Team (assigned)
{
  "id": "4f1c…",
  "status": "IN_REVIEW",
  "fullName": "Aria Testperson",
  "dateOfBirth": "1990-04-12",
  "phone": "••• ••• •• 47",
  "address": { "city": "Springfield", "country": "US" },
  "nationalId": "•••• 4417",
  "documents": [{ "id": "9b2e…", "name": "id-scan.pdf", "sizeBytes": 182034, "scanStatus": "CLEAN" }],
  "allowedActions": ["reveal", "transition:INFO_REQUESTED", "transition:APPROVED", "transition:REJECTED", "download"]
}

// GET /api/cases/:id as Admin with an active break-glass grant (optional fields omitted when inactive)
{
  "id": "4f1c…",
  "status": "IN_REVIEW",
  "fullName": "Aria Testperson",
  "dateOfBirth": "1990-04-12",
  "phone": "+14155550147",
  "address": { "line1": "1 Main St", "city": "Springfield", "country": "US" },
  "nationalId": "•••• 4417",
  "ownerId": "…",
  "assignedToId": "…",
  "documents": [{ "id": "9b2e…", "name": "id-scan.pdf", "sizeBytes": 182034, "scanStatus": "CLEAN" }],
  "breakGlassExpiresAt": "2026-11-18T12:15:00.000Z",
  "breakGlassReason": "Emergency review after escalation",
  "allowedActions": ["reveal", "download", "assign", "close"]
}

// POST /api/cases/:id/reveal → 200
{ "field": "nationalId", "value": "AB-1234-4417" }   // Cache-Control: no-store

// GET /api/documents/:id/download-url → 200
{ "url": "https://storage…?X-Amz-Expires=60…", "expiresInSeconds": 60 }
```

## 4. Status state machine

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> SUBMITTED: Customer (owner) · ≥1 document
  SUBMITTED --> IN_REVIEW: Team (assignee)
  IN_REVIEW --> INFO_REQUESTED: Team · message required
  INFO_REQUESTED --> IN_REVIEW: Customer · response provided
  IN_REVIEW --> APPROVED: Team · reason
  IN_REVIEW --> REJECTED: Team · reason
  APPROVED --> CLOSED: Admin
  REJECTED --> CLOSED: Admin
  CLOSED --> IN_REVIEW: Admin · reopen reason
```

| From | To | Allowed role | Condition |
|---|---|---|---|
| DRAFT | SUBMITTED | Customer (owner) | Required fields valid, ≥ 1 document |
| SUBMITTED | IN_REVIEW | Team (assignee) | Case is assigned |
| IN_REVIEW | INFO_REQUESTED | Team (assignee) | Message to customer required |
| INFO_REQUESTED | IN_REVIEW | Customer (owner) | Response or new document |
| IN_REVIEW | APPROVED / REJECTED | Team (assignee) | Decision reason required |
| APPROVED / REJECTED | CLOSED | Admin | — |
| CLOSED | IN_REVIEW | Admin | Reopen reason (audited) |

Implement as a **pure function** over a transition table (`src/server/policy/transitions.ts`) with unit tests for every allowed **and** every disallowed pair. Wrong role → 403; right role, wrong status → 409.

## 5. Data model

```prisma
model User {
  id           String   @id @default(uuid())
  email        String   @unique            // PII, lower-cased
  passwordHash String                      // Secret (Argon2id)
  role         Role                        // CUSTOMER | TEAM | ADMIN
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now())
  lastLoginAt  DateTime?
}

model Session {
  id        String   @id @default(uuid())
  userId    String
  tokenHash String   @unique               // SHA-256(token)
  expiresAt DateTime
  lastSeenAt DateTime
  ip        String?
  userAgent String?
}

model Case {
  id              String   @id @default(uuid())
  ownerId         String
  assignedToId    String?
  status          Status   @default(DRAFT)
  fullName        String                   // PII
  dateOfBirth     DateTime                 // PII
  phone           String                   // PII
  address         Json                     // PII
  nationalIdEnc   String                   // Sensitive: v1:iv:ct:tag
  nationalIdLast4 String
  reason          String                   // PII (free text)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}

model CaseNote       { id String @id @default(uuid()) caseId String authorId String body String createdAt DateTime @default(now()) }
model StatusChange   { id String @id @default(uuid()) caseId String from Status to Status actorId String reason String? createdAt DateTime @default(now()) }
model BreakGlassGrant{ id String @id @default(uuid()) caseId String adminId String reason String expiresAt DateTime createdAt DateTime @default(now()) }

model Document {
  id                    String   @id @default(uuid())
  caseId                String
  uploaderId            String
  storageKey            String   @unique  // cases/{caseId}/{uuid}
  mimeType              String
  sizeBytes             Int
  sha256                String
  originalNameSanitised String
  scanStatus            ScanStatus @default(PENDING)
  createdAt             DateTime @default(now())
}

model AuditEvent {                          // append-only
  id           String   @id @default(uuid())
  at           DateTime @default(now())
  actorId      String?
  actorRole    Role?
  action       AuditAction
  resourceType String
  resourceId   String?
  outcome      Outcome                     // ALLOW | DENY
  reason       String?
  ip           String?
  requestId    String
}
```
