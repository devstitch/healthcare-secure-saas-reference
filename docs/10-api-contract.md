# 10 — API Contract, State Machine & Data Model

**Author:** Principal Engineer · **Implemented by:** Backend Engineer · **Consumed by:** Frontend Engineer · **Tested by:** QA Lead

Every endpoint here needs: a schema in `packages/schemas`, a policy action, an audit action (if it changes state or reads sensitive data), and at least one attack test. **No endpoint exists unless it is listed here.**

## 1. Endpoints

All paths below are **relative to `/api`** — they are Next.js route handlers in `apps/web/src/app/api/**/route.ts`, served from the same origin as the UI (e.g. `GET /cases/:id` is `GET /api/cases/:id` in `app/api/cases/[id]/route.ts`). Every export is built with `defineRoute()` ([03 §5](03-architecture.md#5-request-pipeline-order-is-mandatory)). Server Actions are not part of the API and are not used.

| Method & path | Purpose | Authorization | Audit |
|---|---|---|---|
| `POST /auth/register` | Create customer account | Public, rate-limited | `USER_REGISTERED` |
| `POST /auth/login` | Start session | Public, rate-limited | `AUTH_LOGIN_*` |
| `POST /auth/logout` | End session | Authenticated | `AUTH_LOGOUT` |
| `GET /me` | Current user + role | Authenticated | — |
| `GET /cases` | List cases (paginated) | Scoped by role | — |
| `POST /cases` | Create draft | Customer | `CASE_CREATED` |
| `GET /cases/:id` | Case detail (role view) | `case:read` | — |
| `PATCH /cases/:id` | Edit fields | `case:update` | `CASE_UPDATED` |
| `POST /cases/:id/transitions` | Change status | State machine + role | `CASE_STATUS_CHANGED` |
| `POST /cases/:id/reveal` | Unmask a field | `case:reveal` (+ reason) | `FIELD_REVEALED` |
| `POST /cases/:id/notes` | Internal note | Team (assigned) / Admin | — |
| `POST /cases/:id/documents` | Upload | `document:upload` | `DOCUMENT_UPLOADED` / `_REJECTED` |
| `GET /cases/:id/documents` | List document metadata | `case:read` | — |
| `GET /documents/:id/download-url` | Short-lived signed URL | `document:download` | `DOCUMENT_DOWNLOAD_URL_ISSUED` |
| `POST /admin/cases/:id/assign` | Assign case | Admin | `CASE_ASSIGNED` |
| `POST /admin/break-glass` | Time-boxed elevated access | Admin + reason | `BREAK_GLASS_STARTED` |
| `GET /admin/users` | List users | Admin | — |
| `PATCH /admin/users/:id` | Change role / deactivate | Admin, target ≠ self | `USER_ROLE_CHANGED` / `USER_DEACTIVATED` |
| `GET /admin/audit` | Query audit log | Admin | — |
| `GET /health` | Liveness | Public | — |

## 2. Request schemas (`packages/schemas`, all `.strict()`)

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
Login       = { email: email(..254), password: str(12..72), ≤ 72 bytes UTF-8 }   // bcrypt limit (Supabase Auth)
Register    = Login
Pagination  = { page: int ≥ 1, size: int 1..50 }
Path params = uuid only
```

## 3. Response examples

```jsonc
// GET /cases/:id as Team (assigned)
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

// POST /cases/:id/reveal → 200
{ "field": "nationalId", "value": "AB-1234-4417" }   // Cache-Control: no-store

// GET /documents/:id/download-url → 200
{ "url": "https://<project>.supabase.co/storage/v1/object/sign/case-documents/cases/…?token=…&download=", "expiresInSeconds": 60 }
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

Implement as a **pure function** over a transition table (`cases/state-machine.ts`) with unit tests for every allowed **and** every disallowed pair. Wrong role → 403; right role, wrong status → 409.

## 5. Data model

Defined as SQL migrations in `supabase/migrations/` (snake_case columns; DTOs map to camelCase). TypeScript types are generated with `supabase gen types typescript`. RLS, column grants and RPC functions for these tables are specified in [06 §8](06-access-control.md#8-database-privileges-and-row-level-security-supabase).

Identity is managed by **Supabase Auth** in the `auth` schema (`auth.users` holds email and the bcrypt password hash; `auth.sessions` / refresh tokens hold sessions). The app never reads or writes those secrets; it links to them through `profiles`.

```sql
CREATE TYPE app_role     AS ENUM ('CUSTOMER', 'TEAM', 'ADMIN');
CREATE TYPE case_status  AS ENUM ('DRAFT', 'SUBMITTED', 'IN_REVIEW', 'INFO_REQUESTED',
                                  'APPROVED', 'REJECTED', 'CLOSED');
CREATE TYPE scan_status  AS ENUM ('PENDING', 'CLEAN', 'INFECTED');
CREATE TYPE outcome      AS ENUM ('ALLOW', 'DENY');
CREATE TYPE audit_action AS ENUM (/* closed catalogue from docs/09 §6 */);

CREATE TABLE profiles (                       -- created by trigger on auth.users insert
  id            uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  email         text NOT NULL UNIQUE,         -- PII, lower-cased (copied from auth.users)
  role          app_role NOT NULL DEFAULT 'CUSTOMER',   -- never from user_metadata
  is_active     boolean  NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);

CREATE TABLE cases (
  id                uuid PRIMARY KEY,         -- generated by the server (AAD for encryption)
  owner_id          uuid NOT NULL REFERENCES profiles(id),
  assigned_to_id    uuid REFERENCES profiles(id),
  status            case_status NOT NULL DEFAULT 'DRAFT',
  full_name         text  NOT NULL,           -- PII
  date_of_birth     date  NOT NULL,           -- PII
  phone             text  NOT NULL,           -- PII
  address           jsonb NOT NULL,           -- PII
  national_id_enc   text  NOT NULL,           -- Sensitive: v1:iv:ct:tag
  national_id_last4 text  NOT NULL,
  reason            text  NOT NULL,           -- PII (free text)
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE case_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES cases(id),
  author_id uuid NOT NULL REFERENCES profiles(id), body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now() );

CREATE TABLE status_changes (                 -- append-only
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES cases(id),
  "from" case_status NOT NULL, "to" case_status NOT NULL,
  actor_id uuid NOT NULL REFERENCES profiles(id), reason text,
  created_at timestamptz NOT NULL DEFAULT now() );

CREATE TABLE break_glass_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES cases(id),
  admin_id uuid NOT NULL REFERENCES profiles(id), reason text NOT NULL,
  expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now() );

CREATE TABLE documents (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id                 uuid NOT NULL REFERENCES cases(id),
  uploader_id             uuid NOT NULL REFERENCES profiles(id),
  storage_key             text NOT NULL UNIQUE,   -- cases/{caseId}/{uuid} in bucket case-documents
  mime_type               text NOT NULL,
  size_bytes              integer NOT NULL,
  sha256                  text NOT NULL,
  original_name_sanitised text NOT NULL,
  scan_status             scan_status NOT NULL DEFAULT 'PENDING',
  created_at              timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_events (                   -- append-only
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  at            timestamptz NOT NULL DEFAULT now(),
  actor_id      uuid,
  actor_role    app_role,
  action        audit_action NOT NULL,
  resource_type text NOT NULL,
  resource_id   uuid,
  outcome       outcome NOT NULL,
  reason        text,
  ip            inet,
  request_id    uuid NOT NULL
);
```

### Write RPCs

Every state-changing endpoint calls exactly one Postgres function that performs the change **and** inserts its audit event in one transaction. All are `EXECUTE`-granted to `service_role` only; the actor is passed in by the server from `user` (there is no `auth.uid()` under the service role). Status-changing functions take the expected current status and fail (→ 409) if it changed concurrently.

| Function | Used by |
|---|---|
| `create_case`, `update_case` | `POST /cases`, `PATCH /cases/:id` |
| `transition_case` | `POST /cases/:id/transitions` |
| `add_case_note` | `POST /cases/:id/notes` |
| `record_document` | `POST /cases/:id/documents` |
| `assign_case` | `POST /admin/cases/:id/assign` |
| `start_break_glass` | `POST /admin/break-glass` |
| `update_user` (also revokes the user's sessions) | `PATCH /admin/users/:id` |
| `write_audit` | Denials, logins/logouts, registration, `FIELD_REVEALED`, `DOCUMENT_DOWNLOAD_URL_ISSUED`, `DOCUMENT_UPLOAD_REJECTED` |
