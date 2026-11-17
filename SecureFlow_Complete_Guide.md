SecureFlow — CompleteWeek 1 Secure Engineering Guide
DevStitch · devstitch-secureflow-reference · Week 1: Secure Engineering Foundation
A client onboarding and document intake portal with three roles (Customer, Team Member, Admin),
used to learn and demonstrate the Week 1 security concepts. This single document contains the
product context, the full architecture specification (the implementation contract for the backend),
every team member's playbook, the QA attack plan, the week plan, ADRs, checklists and repository
templates.
Person Role
Saboor Founder & Head of Delivery
Asad Principal Product Engineer — author of the architecture specification
Junaid Senior Full-Stack Product Engineer
Hassan Frontend Product Engineer / UI/UX
Asad-ul-Haq Product Delivery Manager & QA Lead
Learning reference implementation — synthetic data only, not a certified production system.
Table of Contents
Part A — Overview & Product
SecureFlow — Project README
00 — Product Context
01 — Data Classification
02 — Responsibility Matrix (Client / DevStitch / Vendor)
Part B — Architecture Specification (Asad)
03 — Architecture
04 — Data-Flow Mapping & Trust Boundaries
05 — Threat Model (STRIDE-lite)
06 — Access-Control Design
09 — SecurityApproach (Technical Specification)
10 — API Contract, State Machine & Data Model
11 — Backend Implementation Rules (Non-negotiables)
12 — Secure SDLC & CI Pipeline
Part C — Team Playbooks
Team Overview
Asad — Principal Product Engineer
Junaid — Senior Full-Stack Product Engineer
Hassan — Frontend Product Engineer / UI/UX
Asad-ul-Haq — Product Delivery Manager & QA Lead
Saboor — Founder & Head of Delivery
Part D — QA, Plan & Delivery
07 — SecurityAcceptance Criteria & QA Attack Matrix
08 — OWASP ASVS Mapping (Level 1 starter)
Week 1 Plan — Secure Engineering Foundation
QA Test Log — Evidence
Part E — Architecture Decision Records
ADR-001: Technology stack
ADR-002: Central policy module with RBAC + ABAC
ADR-003: Private object storage with signed URLs
ADR-004: Application-level encryption for national ID
ADR Template
Part F — Checklists & Templates
Checklist — PR Security Review
Checklist — Adding a New Data Field
Checklist — Secure File Upload & Download
Checklist — Safe Logging & Audit
Runbook — Secret Exposure & Rotation
Checklist — Making the Repository Public
Learning Notes Template
Security Policy
Part G — Repository Files
.env.example
.gitignore
.github/CODEOWNERS
.github/pull_request_template.md
Part A — Overview & Product
SecureFlow — Project README
A learning reference implementation, not a certified or production-ready system. All data in
this repository is synthetic.
SecureFlow is a small SaaS-style client onboarding and document intake portal, built by the
DevStitch team as the practical outcome of Week 1 of our Secure Engineering program.
A Customer submits personal details and sensitive documents, a Team Member reviews the cases
assigned to them, and an Admin manages users, assignment and the audit trail. The same workflow
is patient intake in Healthcare, KYC onboarding in FinTech, and client onboarding in B2B SaaS.
The goal is not feature depth. The goal is provable security: every security claim this system makes
is backed by an automated attack test that runs in CI.
What it demonstrates
Control Where Proven by
Data classification drives masking, encryption and logging docs/01 AC-13, AC-22
Trust boundaries and data-flow mapping docs/04 Threat model
Server-side authorization (RBAC + ABAC), resource ownership docs/06 AC-01 – AC-09
Strict API validation, no mass assignment docs/10 AC-05, AC-14
Private document upload / signed-URL download docs/09 AC-10 – AC-12
Append-only audit log, redacted application logs docs/09 AC-13, AC-22
Secrets via validated environment config docs/09 AC-17, AC-19
Secure SDLC: secret scan, SAST, dependency & container scan docs/12 AC-19, AC-20
Full list of acceptance criteria: docs/07-security-acceptance-criteria.md
Roles
Role Can Cannot
Customer Create, edit and submit own cases; upload
documents; respond to info requests
See anyone else's data; change status
beyond submit/respond
Team
Member
Work on assigned cases; reveal masked
fields with a reason (audited)
See unassigned cases; assign; manage
users; read audit log
Admin Manage users, assign cases, read audit log,
break-glass access (flagged)
Read documents or full PII silently; edit
audit events; change own role
Quick start
bash
Seeded demo accounts are printed by the seed script (local only).
Repository layout
Start with the docs index: docs/README.md
Team
Person Role
Saboor Founder & Head of Delivery
Asad Principal Product Engineer — architecture & final technical review
Junaid Senior Full-Stack Product Engineer — backend & CI
Hassan Frontend Product Engineer / UI/UX
Asad-ul-Haq Product Delivery Manager & QA Lead
Security
Found a problem? See SECURITY.md.
License
MIT
00 — Product Context
Owner: Saboor · Reviewer: Asad · Status: Draft for Week 1
cp .env.example .env # local values only — never commit .env
docker compose up --build
# web: http://localhost:3000 api: http://localhost:4000
npm run db:seed # synthetic users and cases
npm test # unit + API tests
npm run test:security # attack suite AC-01..AC-22
apps/api Backend API (NestJS/Express, TypeScript)
apps/web Frontend (Next.js)
packages/policy Central authorization: can(user, action, resource)
packages/schemas Shared Zod validation schemas
tests/security Attack suite (AC-01..AC-22)
docs/ Architecture, security specification, plans, ADRs,
checklists, learning notes
What we are building
SecureFlow is a client onboarding and document intake portal.
1. A Customer registers, fills in personal details (name, date of birth, phone, address, national ID /
account number) and uploads supporting documents (ID scan, bank statement or medical
report).
2. An Admin assigns the case to a Team Member.
3. The Team Member reviews the case, may request more information, and approves or rejects it.
4. The Admin closes the case. Every security-relevant action is recorded in an audit log.
Why this domain
The same workflow appears in most products DevStitch builds:
Industry Equivalent workflow Typical sensitive data
Healthcare Patient intake Medical reports, insurance IDs
FinTech KYC / customer onboarding National ID, bank statements
B2B SaaS Client onboarding Contracts, contact PII, company documents
Getting this one workflow right teaches the patterns we will reuse in client work.
Objective of Week 1
Not feature depth — provable security. At the Friday demo we must be able to:
explain the security architecture,
show how sensitive data flows through the system,
demonstrate role and data isolation,
show QA trying (and failing) to break those controls.
Users and what they care about
User Goal What would hurt them
Customer Get onboarded quickly Their ID or documents seen by another customer
or leaked
Team Member Review assigned cases efficiently Being blamed for access they did not make
(needs audit)
Admin Keep operations running, control
access
Silent misuse of privileged access
DevStitch /
client
Ship a trustworthy product Breach, regulatory penalty, loss of trust
In scope (Week 1)
Authentication · private customer records · RBAC + ABAC · private document upload/download ·
status management · masking & reveal · audit logging · safe application logging · API validation ·
secrets handling · CI security checks.
Out of scope (Week 1)
Payments · real email delivery (stubbed outbox) · MFA / SSO · mobile app · AI features · real malware
scanning (pluggable stub) · multi-tenancy.
Hard rule
No real client names, real people's data or real documents in this repository — ever. Seed data is
generated with Faker using obviously fake ID formats.
Open questions for this doc (Saboor)
Which industry variant do we use in the demo narrative (Healthcare, FinTech or neutral)?
What is the retention period after a case is closed?
Do customers need to download their own submitted documents?
01 — Data Classification
Owner: Saboor (requirements) · Reviewer: Asad · Used by: everyone
Classification drives every other control: what is masked, encrypted, logged, exported, and who can
see it. No new field may be added to the data model without a row in the field register below (see
checklists/new-data-field.md).
Classification levels
Level Definition Examples Handling rules
Public Safe for anyone Product name, status labels No restrictions
Internal Business data not
meant for
customers
Internal notes, assignment,
audit events
Staff only; may be logged by ID
PII Identifies a person Name, email, phone,
address, DOB
Authorised roles only; never in app
logs; masked in lists
Sensitive /
Regulated
High harm if
exposed
National ID / account
number, uploaded ID, bank
or medical documents
Encrypted or private storage; masked
by default; reveal and download
audited; never logged; never bulkexported
Secret Credentials DB password, encryption
key, storage keys, session
tokens
Only in secret store / env; never in
code, logs, client bundle or tickets;
rotate on exposure
Field register
Entity.field Class Stored as Visible to In logs?
user.email PII Plain, unique,
lower-cased
Self, Admin User ID
only
user.passwordHash Secret Argon2id hash Never returned Never
session.tokenHash Secret SHA-256 of
token
Never returned Never
case.fullName PII Plain Owner, assignee,
admin
Never
case.dateOfBirth PII Date Owner, assignee;
admin year only
Never
case.phone PII Plain Owner; others
masked
Never
case.address PII Plain (JSON) Owner; others city
only
Never
case.nationalIdEnc Sensitive AES-256-GCM
ciphertext
Reveal only,
audited
Never
case.nationalIdLast4 PII Plain Owner, assignee,
admin
Never
case.reason PII (free
text)
Plain Owner, assignee,
admin
Never
caseNote.body Internal Plain Team, Admin Never
(content)
document.storageKey Internal Random UUID
path
Server only Doc ID
only
document.file (object) Sensitive Private bucket Signed URL after
authz
Never
document.originalNameSanitised PII (may
leak)
Sanitised
string
Owner, assignee Never
Entity.field Class Stored as Visible to In logs?
auditEvent.* Internal Append-only
table
Admin N/A
Signed download URL Secret
(short-lived)
Not stored Requesting user
only
Never
Retention (to confirm — Saboor)
Data Proposed retention Deletion method
Closed case PII +
documents
90 days after CLOSED (demo
value)
Delete DB rows and bucket objects in
one job
Audit events 1 year Archived, not edited
Sessions Until expiry + 7 days Scheduled cleanup
Application logs 14 days Log store retention
Sensitive-data questions (Saboor to answer)
1. Minimisation: what is the minimum data we actually need? Can DOB be an age range? Can
national ID be last-4 only?
2. Retention: how long is each class kept after a case closes, and how is it deleted from DB and
storage?
3. Access: who at the client, at DevStitch and at each vendor can ever access production data, and
with what approval?
4. Rights: what happens on a customer data-access or deletion request?
5. Regulation: which regulations would apply if this were real (e.g. HIPAA, PCI DSS, GDPR, local
data-protection law), and what would each change in the design?
Decisions log
Date Decision By
Week 1 Mon National ID stored encrypted + last-4 column Saboor, Asad
02 — Responsibility Matrix (Client / DevStitch / Vendor)
Owner: Saboor · Reviewer: Asad
In real engagements, many security failures happen in the gaps between parties ("we thought you
were doing that"). This matrix makes each responsibility explicit.
Area Client DevStitch Vendor (cloud, storage,
email, AI)
Data ownership & lawful
basis
Owns and decides Advises, implements —
Data classification &
retention policy
Approves Proposes, implements —
Application accesscontrol model
Approves role
model
Designs, builds, tests —
Infrastructure security Approves Configures securely (IaC) Physical, hypervisor,
managed service
Production data access Grants / revokes Break-glass only, timeboxed, logged
Per vendor DPA
Secrets & encryption
keys
Owns production
accounts
Uses via secret store; no
personal copies
KMS / secret store
Vulnerability
management
Accepts risk
decisions
Scans, patches, reports Patches managed
services
Incident response Notifies regulators
/ users
Detects, investigates, fixes Notifies us of incidents
on their side
Backups & restore Defines RPO/RTO Implements and tests
restore
Provides durability
User offboarding Tells us who leaves Removes access same day —
Engagement scenarios to agree with every client
1. Who approves an engineer's access to production data, and how long does it last?
2. Who tells end users and regulators if there is a breach, and within what time?
3. Which vendors will process client data, and has the client approved each one?
4. Who holds the production cloud account root/owner credentials?
5. What happens to data and access when the engagement ends?
How this applies to SecureFlow
DevStitch builds and tests the access controls (docs 06, 07).
The "client" is simulated by Saboor for approval decisions.
MinIO / S3 is the storage vendor; in Week 2 an AI vendor is added and must appear in this table
before any data is sent to it.
Part B — Architecture Specification (Asad)
03 — Architecture
Author: Asad, Principal Product Engineer · Status: Approved for implementation Audience: Junaid
(backend API), Hassan (frontend), Asad-ul-Haq (test design)
This document, together with 04, 05, 06, 09, 10 and 11, is the implementation contract. Junaid
builds the API exactly to it; Hassan builds the UI against the API contract; Asad-ul-Haq tests
against it. Any deviation needs a short ADR in adr/ and Asad's approval before merge.
1. Principles
1. Nothing from the browser is trusted. All authentication, authorization and validation happen
in the API.
2. One place for authorization. Every decision goes through packages/policy — no ad-hoc role
checks.
3. Deny by default. A route is authenticated unless explicitly on the public allowlist; a field is
hidden unless a view includes it.
4. Least privilege everywhere — users, team members, admins, the DB user, the storage
credentials and CI tokens.
5. Classification drives handling. The field register in 01 decides masking, encryption and
logging.
6. Every control has a test that fails if the control is removed.
2. System overview
TB4 · Third parties
TB3 · Data stores
TB2 · Application (trusted)
TB1 · Untrusted client
HTTPS + session cookie
env
TLS · scoped SQL (sf_app)
sign URL (≤ 60 s)
redacted data only
direct download via signed
URL
(issued only after authz)
Browser
Next.js · Customer / Team /
Admin
API service
authn · validation · policy ·
audit
Policy module
can(user, action, resource)
Logger
redaction · no PII
Secrets / config
validated at boot
PostgreSQL
users · cases · audit
Object storage
MinIO / S3 · private
Email / AI vendor
(Week 2+, stubbed)
3. Technology stack
Layer Choice Why
Language TypeScript end to end One language for the whole team; shared
validation types
Frontend Next.js (App Router) Familiar; easy permission-aware UI
Backend NestJS or Express RESTAPI (separate
service)
Makes the browser→server trust boundary
explicit
Validation Zod schemas in packages/schemas Single source of truth; strict parsing rejects
unknown keys
Database PostgreSQL + Prisma Parameterised queries, migrations, optional RowLevel Security
File
storage
MinIO locally (S3-compatible) Same code path as AWS S3
Auth Proven session library + Argon2id No hand-rolled crypto
Logging pino with redact paths Structured logs with built-in redaction
Tests Vitest/Jest, Supertest, Playwright Unit, API attack tests, UI checks
Local run Docker Compose One-command start for reviewers
CI GitHub Actions Free CodeQL and secret scanning on public repos
Decision record: ADR-001
4. Backend module layout ( apps/api )
Each module has a controller (HTTP only), service (business rules + authorization), repository (DB
access only) and DTOs. Controllers never touch Prisma; repositories never make authorization
decisions.
apps/api/src/
├── main.ts # bootstrap: config check → middleware pipeline →
routes
├── config/env.schema.ts # Zod schema for ALL env vars; app exits if
invalid
├── common/
│ ├── request-id.ts # X-Request-Id generate/propagate
│ ├── security-headers.ts # helmet-style headers, CORS allowlist
│ ├── csrf.ts # Origin check on state-changing requests
│ ├── rate-limit.ts # named limiters (login, reveal, download …)
│ ├── validate.ts # validate(schema) middleware, strict parsing
│ ├── errors.ts # AppError types + global error handler
│ └── logger.ts # pino + redact paths, no request bodies
├── auth/ # register, login, logout, session middleware
│ ├── password.ts # Argon2id hash/verify
│ └── session.repo.ts # stores SHA-256(token), never the token
├── policy/authorize.ts # loadAuthorizedCase(), requireRole() — wraps
packages/policy
├── crypto/field-crypto.ts # AES-256-GCM encrypt/decrypt for nationalId
├── audit/
│ ├── audit.actions.ts # closed enum of audit action names
│ └── audit.service.ts # write(), deny(); same transaction as the change
├── cases/ # controller, service, repo, dto, statemachine.ts
├── documents/ # controller, service, storage.adapter.ts,
│ # file-inspector.ts (magic bytes),
scanner.port.ts
├── admin/ # users, assignment, break-glass, audit query
└── db/prisma.ts # client + withUserContext() for RLS
5. Request pipeline (order is mandatory)
# Stage Responsibility On failure
1 Request ID Generate UUID, attach to logs and X-Request-Id
response header
—
2 Security headers &
CORS
CSP, HSTS, nosniff, frame-ancestors 'none' ;
CORS only for CORS_ORIGINS , credentials true
Blocked by browser
3 Body limits JSON ≤ 100 KB; multipart only on upload route, ≤ 10
MB
413
PAYLOAD_TOO_LARGE
4 Rate limiting Route-specific limiter (09) 429 RATE_LIMITED
5 Authentication Cookie → SHA-256 → session lookup → expiry +
user.isActive → req.user
401
UNAUTHENTICATED
6 CSRF / Origin For POST/PATCH/PUT/DELETE: Origin must be in
CORS_ORIGINS
403 FORBIDDEN
7 Validation Zod strict parse of params, query, body; unknown
keys rejected
400
VALIDATION_FAILED
8 Authorization Service loads resource, calls can() ; deny → audit
ACCESS_DENIED
404 or 403
9 Business rules State machine, file checks, assignment rules 409 / 415
10 Persistence + audit Change and audit event in one DB transaction 500, nothing
committed
11 Response DTO Role-specific view, masking applied, never raw rows —
12 Error handler Map to error contract; log redacted error + requestId;
no stack in body
500 INTERNAL
6. Frontend architecture ( apps/web )
One API client using credentials: 'include' ; no tokens in localStorage/sessionStorage.
/me loaded once → route guards by role (usability only; the API enforces).
Action buttons driven by allowedActions returned by the API — the UI never re-implements
policy.
Sensitive values arrive masked; reveal is an explicit API call with a reason.
Strict CSP, only NEXT_PUBLIC_* config, production source maps off.
Details: team/hassan.md
7. Environments
Environment Data Secrets Who has access
Local Synthetic seed .env from
.env.example
Developer
CI / test Synthetic fixtures
generated per run
Generated per run; no real
secrets
GitHub Actions (readonly token)
Production
(hypothetical)
Real Secret manager only Nobody standing; breakglass only
Production data is never copied to lower environments.
04 — Data-Flow Mapping & Trust Boundaries
Author: Asad · Implemented by: Junaid, Hassan · Tested by: Asad-ul-Haq
A trust boundary is any point where data moves between components with different levels of trust.
Every crossing needs a control. Asad-ul-Haq derives test cases directly from the Control column in
each flow.
Trust boundaries
ID Boundary What crosses
it
Threats Controls
TB1→TB2 Browser → API Credentials,
PII, files, IDs
Spoofing,
IDOR,
tampering,
injection, CSRF,
brute force
TLS; HttpOnly/Secure/SameSite
cookies; Origin check; strict schemas;
rate limits; server-side authz on every
request
TB2→TB3 API →
PostgreSQL
Queries with
PII
SQL injection,
over-broad
queries,
credential leak
ORM parameterisation;
owner/assignee-scoped queries;
least-privilege sf_app ; optional
RLS; TLS
TB2→TB3 API → object
storage
Document
bytes, keys
Public bucket,
guessable keys,
leaked URLs
Private bucket; random keys; signed
URLs ≤ 60 s; no list permission
TB2→TB4 API → vendors Notifications,
(later) AI
prompts
Over-sharing,
vendor breach
Minimisation; redaction before
sending; vendor in 02
CI→env Pipeline →
environments
Code, secrets Secret leakage,
supply-chain
attack
Secret scanning; actions pinned to
SHA; read-only tokens; no prod
secrets in CI
Where each data class may exist
Data
class
Browser API
memory
App logs PostgreSQL Object
storage
Third parties
Secret Session cookie
only (HttpOnly)
Yes Never Hashes only — Never
Sensitive Masked; revealed
value briefly
Yes Never Encrypted Private
objects
Never (Week 2:
redacted only)
PII Role-specific view Yes Never
(IDs only)
Plain — Minimised
Internal Staff views Yes IDs, codes Plain — No
DF-1 · Register and log in
sequenceDiagram
participant B as Browser (TB1)
participant A as API (TB2)
participant D as PostgreSQL (TB3)
B->>A: POST /auth/login {email, password}
Note over A: rate limit · Origin check · Zod
A->>D: find user by email
A->>A: Argon2id verify (generic error on any failure)
A->>D: insert session {SHA-256(token), expiresAt}
A->>D: audit AUTH_LOGIN_SUCCESS / FAILURE
A-->>B: Set-Cookie sf_session (HttpOnly; Secure; SameSite=Lax)
# Step Boundary Data Control
1 Browser posts email +
password
TB1→TB2 PII,
Secret
TLS; Origin check; login rate limit; Zod
(email, password 12–128)
2 Look up user, verifyArgon2id
hash
TB2→TB3 Secret Same generic error and similar timing for
unknown email / wrong password
3 Create session: random 32
bytes, store SHA-256
TB2→TB3 Secret Rotate session on login; token never logged
4 Set cookie sf_session TB2→TB1 Secret HttpOnly; Secure; SameSite=Lax; Path=/;
token not in body
5 Audit login success / failure TB2→TB3 Internal On failure, no raw email in audit (user ID if
known)
DF-2 · Customer creates and submits a case
# Step Boundary Data Control
1 POST /cases with personal
details
TB1→TB2 PII,
Sensitive
Auth; strict schema; ownerId from
session only
2 Encrypt nationalId , extract last4
TB2 Sensitive AES-256-GCM, AAD = caseId;
plaintext never leaves the service
3 Insert case + CASE_CREATED in
one transaction
TB2→TB3 PII Audit stores field names only, never
values
4 Return customer view DTO TB2→TB1 PII nationalId masked;
allowedActions included
5 POST /cases/:id/transitions
{to: SUBMITTED}
TB1→TB2 Internal loadAuthorizedCase ; state machine;
≥ 1 document; audit
DF-3 · Document upload
# Step Boundary Data Control
1 Multipart upload to
/cases/:id/documents
TB1→TB2 Sensitive Auth; owner + editable status; 10 MB /
5 files limits
2 Inspect bytes in memory TB2 Sensitive Magic bytes must match pdf/jpg/png;
filename sanitised; SHA-256
3 PUT object with random key TB2→TB3 Sensitive Private bucket; key
cases/{caseId}/{uuid} ; no user
input in key
4 Insert document row, scanStatus
PENDING → CLEAN (stub)
TB2→TB3 Internal Download blocked until CLEAN
5 Audit DOCUMENT_UPLOADED /
_REJECTED
TB2→TB3 Internal Reason code only; never contents or
original name
DF-4 · Document download
# Step Boundary Data Control
1 GET /documents/:id/downloadurl
TB1→TB2 Internal Auth; load document → its case →
can(document:download)
2 Sign URL (≤ 60 s, ContentDisposition: attachment )
TB2→TB3 Secret Storage credentials never reach the
browser; URL never logged
3 Audit URL issued TB2→TB3 Internal Actor + document ID
4 Browser fetches directly from
storage
TB1→TB3 Sensitive Signature + expiry enforced by
storage; bucket not listable
Browser (TB1) API (TB2) PostgreSQL (TB3) Object storage (TB3)
Browser (TB1) API (TB2) PostgreSQL (TB3) Object storage (TB3)
alt [denied]
[allowed]
GET /documents/:id/download-url
load document → case
can(user, "document:download", case)?
audit ACCESS_DENIED
404 / 403
audit DOCUMENT_DOWNLOAD_URL_ISSUED
{url (≤ 60 s, attachment)}
GET signed URL
file
DF-5 · Reveal nationalID
# Step Boundary Data Control
1 POST /cases/:id/reveal {field,
reason}
TB1→TB2 Internal Auth; reveal rate limit; reason 10–
300 chars
2 Authorise: assignee, or admin with
active break-glass
TB2 — Customer gets last-4 only; others
404/403
3 Write FIELD_REVEALED with reason TB2→TB3 Internal Fail closed: if audit write fails,
value is not returned
4 Decrypt and return value once TB2→TB1 Sensitive Cache-Control: no-store ;
value never logged
DF-6 · Admin break-glass
# Step Boundary Data Control
1 POST /admin/break-glass
{caseId, reason}
TB1→TB2 Internal Admin role; reason 20–500 chars; one
active grant per case
2 Store grant with 15-minute expiry TB2→TB3 Internal Policy checks for an active grant on
admin reveal/download
3 Audit BREAK_GLASS_STARTED
(flagged)
TB2→TB3 Internal Highlighted in audit viewer;
BREAK_GLASS_ENDED on expiry
Data-flow review checklist (for any new feature)
Which boundaries does the new flow cross?
What data class crosses each boundary?
Which control applies at each crossing, and where is it in code?
Which test proves it?
Does any new data go to logs, a vendor or the browser that did not before?
05 — Threat Model (STRIDE-lite)
Author: Asad · Reviewed with: Asad-ul-Haq
Method: for each trust boundary in 04, ask the six STRIDE questions. Every threat must map to a
control and a test. A threat with no test is an open risk.
Threat Example in SecureFlow Control Test
Spoofing Stolen or guessed session;
credential stuffing
Random 32-byte tokens, HttpOnly
cookie, expiry, login rate limits,
generic errors
AC-15, AC16, AC-21
Tampering Customer edits status , ownerId
or role in a request
Strict schemas, owner from
session, server-side state machine
AC-05, AC06
Repudiation Team member denies viewing a
national ID
Append-only audit with actor,
reason, time; DB user cannot
update/delete audit
AC-09, AC22
Information
disclosure
IDOR on cases/documents; PII in
logs; leaked or reused download
URLs; stack traces
Policy on every request, 404 for
invisible resources, redaction, 60 s
signed URLs, error contract
AC-01–04,
AC-10, AC13, AC-14,
AC-17
Denial of
service
Huge uploads, unbounded list
queries
Body limits, page size ≤ 50, rate
limits
AC-11
Elevation of
privilege
Team member self-assigns; admin
changes own role; customer
approves own case
Role checks on admin routes, selfrole change blocked, transition
table
AC-06, AC07, AC-09
Boundary-specific threats
Boundary Additional threat Control
TB1→TB2 Stored XSS via reason or
notes
Output as text, strict CSP (AC-18)
TB1→TB2 CSRF on state-changing routes SameSite=Lax + Origin check
TB2→TB3
(storage)
Malicious file disguised as PDF Magic-byte check, attachment disposition, scanner
port (AC-11)
TB2→TB3
(storage)
Path traversal via filename Random keys, sanitised names (AC-12)
CI Malicious dependency / leaked
secret
Dependency scan, gitleaks, pinned actions (AC-19,
AC-20)
Accepted risks (Week 1)
Risk Why accepted Revisit
No MFA Out of scope for Week 1 Week 2
Malware scanning is a stub Interface exists; real scanner later Week 2
Single tenant Multi-tenancy is a Week 3 topic Week 3
06 — Access-Control Design
Author: Asad (design) · Implemented by: Junaid (API), Hassan (UI behaviour) · Tested by: Asad-ulHaq
SecureFlow combines RBAC (what a role may do) with ABAC (whether it applies to this resource:
owner, assignee, status, active break-glass grant). Every route calls one central policy module.
1. Authentication vs authorization
Authentication (AuthN) Authorization (AuthZ)
Question Who are you? May you do this to this thing?
When Login, then on every request via session On every request, afterAuthN
Input Credentials, session cookie Trusted req.user + resource loaded from the DB
Output req.user Allow, or 404 / 403
Never Trust a user ID sent by the client Trust a role, owner or ID sent by the client
Hiding a button in the UI is a usability feature, not a security control.
2. Action catalogue
case:list case:read case:create case:update case:submit
case:transition case:reveal case:assign case:close
document:upload document:download
user:manage audit:read breakglass:start
4. Policy function
3. Access-control matrix
Action Customer Team Member Admin
List cases Own only Assigned only All (masked view)
Read case detail Own Assigned Yes (masked)
Create case ✔ ✘ ✘
Edit case fields Own, in DRAFT /
INFO_REQUESTED
✘ ✘
Reveal national ID Own, last-4 only Assigned + reason
(audited)
Break-glass + reason
(flagged)
Upload document Own, in DRAFT /
INFO_REQUESTED
✘ ✘
Download
document
Own Assigned (audited) Break-glass only
Change status Submit, respond Review transitions on
assigned
Close, reopen
Assign case ✘ ✘ ✔
Manage users /
roles
✘ ✘ ✔ (not own role)
Read audit log ✘ ✘ ✔
Edit / delete audit
events
✘ ✘ ✘ — nobody
ts
Every case response includes allowedActions computed by this same function, so the frontend
never re-implements rules.
5.Implementation pattern Junaid must use
// packages/policy/src/can.ts
export function can(user: User, action: Action, c?: Case, ctx?: Ctx): boolean {
switch (action) {
case "case:read":
return user.role === "ADMIN"
|| (user.role === "CUSTOMER" && c!.ownerId === user.id)
|| (user.role === "TEAM" && c!.assignedToId === user.id);
case "case:update":
case "document:upload":
return user.role === "CUSTOMER" && c!.ownerId === user.id
&& ["DRAFT", "INFO_REQUESTED"].includes(c!.status);
case "document:download":
return (user.role === "CUSTOMER" && c!.ownerId === user.id)
|| (user.role === "TEAM" && c!.assignedToId === user.id)
|| (user.role === "ADMIN" && !!ctx?.activeBreakGlass);
case "case:reveal":
return (user.role === "TEAM" && c!.assignedToId === user.id)
|| (user.role === "ADMIN" && !!ctx?.activeBreakGlass);
case "case:assign": case "case:close":
case "user:manage": case "audit:read": case "breakglass:start":
return user.role === "ADMIN";
// case:transition is decided by the state machine table (docs/10)
default:
return false; // deny by default
}
}
ts
6. Rules that prevent common bypasses
404, not 403, for resources the user may not see — IDs cannot be probed for existence.
403 only when the user can see the resource but may not perform the action.
UUIDs for all public IDs (defence in depth; authorization still decides).
No mass assignment: schemas are strict allowlists; role , ownerId , status , assignedToId
are never accepted by generic update endpoints.
Owner and actor come from the session, never from the body.
Admins cannot change their own role, and cannot read documents or full PII without breakglass.
Every denial is audited as ACCESS_DENIED .
 
// apps/api/src/policy/authorize.ts
export async function loadAuthorizedCase(user: User, action: Action, caseId: strin
const c = await caseRepo.findById(caseId);
const ctx = await breakGlassRepo.activeFor(user, caseId);
if (!c || !can(user, "case:read", c, ctx)) { // invisible → 404
await audit.deny(user, action, "case", caseId);
throw new NotFoundError();
}
if (action !== "case:read" && !can(user, action, c, ctx)) { // visible, not allo
await audit.deny(user, action, "case", caseId);
throw new ForbiddenError();
}
return { case: c, ctx };
}
// Lists are never "load all, then filter" — the query itself is scoped:
export function listCasesFor(user: User, page: Page) {
const where =
user.role === "CUSTOMER" ? { ownerId: user.id }
: user.role === "TEAM" ? { assignedToId: user.id }
: {}; // ADMIN: all, masked vie
return prisma.case.findMany({ where, take: Math.min(page.size, 50), skip: page.o
}
// Every handler follows the same shape:
const { case: c, ctx } = await loadAuthorizedCase(req.user, "document:download", c
const out = await documentService.issueDownloadUrl(req.user, c, docId);
return toDownloadUrlDto(out);
7. Role-specific response views (masking contract)
Field Customer (own) Team (assigned) Admin
(default)
Admin (breakglass)
fullName Full Full Full Full
dateOfBirth Full Full Year only Full
phone Full ••• ••• •• 47 ••• ••• ••
47
Full
address Full City only; reveal for full City only Full
nationalId •••• 4417 (no full
reveal)
•••• 4417 ; reveal +
reason
•••• 4417 Reveal + reason
internalNotes Never ✔ ✔ ✔
documents List + download List + download
(audited)
Metadata only Download
(audited)
allowedActions ✔ ✔ ✔ ✔
Implement as three DTO mappers: toCustomerView , toTeamView , toAdminView(c, ctx) .
8. Database privileges and Row-Level Security
 
sql
-- Two DB users: migrations run as sf_migrator, the app runs as sf_app.
GRANT SELECT, INSERT, UPDATE, DELETE
ON users, sessions, cases, case_notes, documents, break_glass_grants TO sf_app;
GRANT SELECT, INSERT ON audit_events, status_changes TO sf_app; -- append-only
REVOKE UPDATE, DELETE, TRUNCATE ON audit_events, status_changes FROM sf_app;
-- Defence in depth (Thursday stretch goal): RLS mirrors the policy module
ALTER TABLE cases ENABLE ROW LEVEL SECURITY;
CREATE POLICY case_visibility ON cases USING (
current_setting('app.role') = 'ADMIN'
OR owner_id = current_setting('app.user_id')::uuid
OR assigned_to_id = current_setting('app.user_id')::uuid );
-- withUserContext() runs SET LOCAL app.user_id / app.role inside each transaction
Decision record: ADR-002
09 — SecurityApproach (Technical Specification)
Author: Asad · Implemented by: Junaid (unless noted)
1. Error contract
VALIDATION_FAILED adds "fields": [{ "path": "phone", "issue": "invalid_format" }] —
never echo submitted values.
HTTP code When
400 VALIDATION_FAILED Schema parse failed or unknown fields present
401 UNAUTHENTICATED No / expired / revoked session, or user deactivated
403 FORBIDDEN User can see the resource but may not perform this action; failed Origin
check
404 NOT_FOUND Resource does not exist or the user may not see it (indistinguishable by
design)
409 INVALID_TRANSITION Role allowed but current status does not permit the change; file count
exceeded
413 PAYLOAD_TOO_LARGE Body or file too large
415 UNSUPPORTED_MEDIA File type check failed
429 RATE_LIMITED Limiter exceeded; Retry-After set
500 INTERNAL Anything unexpected; details only in redacted server log
 
json
{ "error": { "code": "NOT_FOUND", "message": "Resource not found", "requestId": "7
2. Sessions and passwords
Item Specification
Session token 32 bytes from CSPRNG; DB stores SHA-256(token) only
Cookie sf_session ; HttpOnly; Secure (all non-local envs); SameSite=Lax; Path=/
Lifetime Idle timeout 30 min; absolute 8 h
Invalidation On logout; all sessions on role change, deactivation or password change
CSRF SameSite=Lax + Origin must match CORS_ORIGINS on POST/PATCH/PUT/DELETE
Passwords Argon2id (OWASP minimum: m = 19 MiB, t = 2, p = 1); length 12–128; reject common
passwords
Login
responses
One generic message for any failure; similar timing for unknown email
Registration No user enumeration (generic response if email already exists)
3. Field encryption (nationalID)
AES-256-GCM via Node crypto ; 32-byte key from FIELD_ENCRYPTION_KEY (base64).
Fresh 12-byte random IV per value; stored as v1:<iv>:<ciphertext>:<tag> (base64 parts) so
keys can rotate by version.
AAD = case ID → a ciphertext copied to another row fails to decrypt.
nationalIdLast4 stored separately, so masked views never decrypt.
Decryption only inside crypto/field-crypto.ts , called only by the reveal service.
Decision record: ADR-004
4. Rate limits
Endpoint Limit Key
POST /auth/login 5 / min and 20 / hour IP + email, and IP
POST /auth/register 5 / hour IP
POST /cases/:id/reveal 10 / hour User
GET /documents/:id/download-url 30 / min User
All other authenticated routes 300 / min User
5. File upload and download
Step Control
1. Authorise Owner, and case in DRAFT or INFO_REQUESTED
2. Limit ≤ 10 MB per file, ≤ 5 files per case — enforced server-side
3. Verify
type
Extension allowlist (pdf, jpg, png) and magic bytes; client MIME header not trusted
4. Sanitise Original filename sanitised and stored separately; never used as key or path
5. Store Key cases/{caseId}/{uuid} ; private bucket; SHA-256 recorded; strip EXIF (stretch)
6. Scan ScannerPort interface; PENDING → CLEAN before download allowed (stub in Week 1)
7. Download Authz → signed URL ≤ 60 s with Content-Disposition: attachment → audit
8. Never Public bucket, listing, serving uploads from the API/web origin, inline rendering of
untrusted HTML/SVG
Decision record: ADR-003 · Checklist: checklists/file-upload.md
6. Audit log
Action catalogue (closed enum)
Event shape: id, at, actorId, actorRole, action, resourceType, resourceId, outcome
(ALLOW|DENY), reason?, ip, requestId
Rules
Written in the same DB transaction as the change it describes.
Sensitive reads (reveal, download URL) fail closed if the audit write fails.
sf_app has INSERT/SELECT only; no edit/delete API exists.
Admin audit viewer highlights BREAK_GLASS_* and ACCESS_DENIED .
7. Application logging and redaction
Application logs Audit log
Purpose Debugging, operations Accountability
Contains requestId, method, route template, status, latency,
userId, role, error code
Actor, action, resource,
outcome, reason, IP, time
Must never
contain
Passwords, tokens, cookies, PII, national IDs,
document contents, request bodies, signed URLs
Sensitive field values
Integrity Normal retention Append-only
Never log request or response bodies. Log only the allowlisted fields above.
pino redact as a safety net: req.headers.cookie , req.headers.authorization ,
res.headers["set-cookie"] , *.password , *.nationalId , *.fullName , *.email ,
*.phone , *.address , *.dateOfBirth , *.token , *.url .
Errors: class, code and stack server-side only; Prisma errors wrapped so query parameters
never appear.
AC-13 seeds canary values and fails if any appear in captured logs.
Checklist: checklists/logging.md
AUTH_LOGIN_SUCCESS AUTH_LOGIN_FAILURE AUTH_LOGOUT USER_REGISTERED
CASE_CREATED CASE_UPDATED* CASE_STATUS_CHANGED CASE_ASSIGNED
FIELD_REVEALED DOCUMENT_UPLOADED DOCUMENT_UPLOAD_REJECTED
DOCUMENT_DOWNLOAD_URL_ISSUED BREAK_GLASS_STARTED
BREAK_GLASS_ENDED
USER_ROLE_CHANGED USER_DEACTIVATED ACCESS_DENIED
* CASE_UPDATED records changed field NAMES, never old or new values
8. Configuration and secrets
Variable Class Rule
DATABASE_URL Secret App user sf_app (least privilege)
DATABASE_MIGRATOR_URL Secret Migration job only, never the running app
FIELD_ENCRYPTION_KEY / _VERSION Secret 32 bytes base64; different per environment; never
in DB
S3_ENDPOINT / S3_BUCKET Config Bucket must be private
S3_ACCESS_KEY_ID /
S3_SECRET_ACCESS_KEY
Secret Scoped to one bucket: put/get only
CORS_ORIGINS Config Exact origins; no wildcard with credentials
COOKIE_SECURE Config true in every non-local env
NODE_ENV , PORT , LOG_LEVEL Config Production refuses LOG_LEVEL=debug
NEXT_PUBLIC_API_URL Public Only NEXT_PUBLIC_* reaches the browser
Boot rule: env.schema.ts validates every variable; outside local dev the app exits if any secret is
missing, too short, or equals a value from .env.example .
Rotation: checklists/secret-rotation.md
9. Security headers
Content-Security-Policy (no inline script, frame-ancestors 'none' ), Strict-TransportSecurity , X-Content-Type-Options: nosniff , Referrer-Policy: no-referrer , CacheControl: no-store on any response containing PII.
10. Production vs development data
Dev and test use synthetic data only; copying production data to lower environments is
prohibited.
No standing production DB access; time-boxed break-glass with reason, logged and reviewed.
In-app admin break-glass follows the same pattern (reason, 15-minute expiry, flagged in audit).
10 — API Contract, State Machine & Data Model
Author: Asad · Implemented by: Junaid · Consumed by: Hassan · Tested by: Asad-ul-Haq
Every endpoint here needs: a schema in packages/schemas , a policy action, an audit action (if it
changes state or reads sensitive data), and at least one attack test. No endpoint exists unless it is
listed here.
1. Endpoints
Method & path Purpose Authorization Audit
POST /auth/register Create
customer
account
Public, rate-limited USER_REGISTERED
POST /auth/login Start session Public, rate-limited AUTH_LOGIN_*
POST /auth/logout End session Authenticated AUTH_LOGOUT
GET /me Current user
+ role
Authenticated —
GET /cases List cases
(paginated)
Scoped by role —
POST /cases Create draft Customer CASE_CREATED
GET /cases/:id Case detail
(role view)
case:read —
PATCH /cases/:id Edit fields case:update CASE_UPDATED
POST
/cases/:id/transitions
Change
status
State machine + role CASE_STATUS_CHANGED
POST /cases/:id/reveal Unmask a
field
case:reveal (+
reason)
FIELD_REVEALED
POST /cases/:id/notes Internal note Team (assigned) /
Admin
—
POST
/cases/:id/documents
Upload document:upload DOCUMENT_UPLOADED /
_REJECTED
GET
/cases/:id/documents
List
document
metadata
case:read —
GET
/documents/:id/downloadurl
Short-lived
signed URL
document:download DOCUMENT_DOWNLOAD_URL_ISSUED
Method & path Purpose Authorization Audit
POST
/admin/cases/:id/assign
Assign case Admin CASE_ASSIGNED
POST /admin/break-glass Time-boxed
elevated
access
Admin + reason BREAK_GLASS_STARTED
GET /admin/users List users Admin —
PATCH /admin/users/:id Change role
/ deactivate
Admin, target ≠ self USER_ROLE_CHANGED /
USER_DEACTIVATED
GET /admin/audit Query audit
log
Admin —
GET /health Liveness Public —
2. Request schemas ( packages/schemas , all .strict() )
 
ts
CreateCase = { fullName: str(2..100),
dateOfBirth: date (past, age 18..120),
phone: E.164,
address: { line1: str(..120), city: str(..60), country: ISO-3166 a
nationalId: /^[A-Z0-9-]{6,20}$/,
reason: str(..1000) }
UpdateCase = CreateCase.partial() // no status, ownerId, assignedToId, r
Transition = { to: enum(Status), reason?: str(10..500) } // reason required for
Reveal = { field: enum("nationalId","address","phone"), reason: str(10..300)
Assign = { assigneeId: uuid } // must be an active TEAM user
BreakGlass = { caseId: uuid, reason: str(20..500) }
UpdateUser = { role?: enum(Role), isActive?: bool } // target != self
Login = { email: email(..254), password: str(12..128) }
Register = Login
Pagination = { page: int ≥ 1, size: int 1..50 }
Path params = uuid only
3. Response examples
 
jsonc
// GET /cases/:id as Team (assigned)
{
"id": "4f1c…",
"status": "IN_REVIEW",
"fullName": "Aria Testperson",
"dateOfBirth": "1990-04-12",
"phone": "••• ••• •• 47",
"address": { "city": "Springfield", "country": "US" },
"nationalId": "•••• 4417",
"documents": [{ "id": "9b2e…", "name": "id-scan.pdf", "sizeBytes": 182034, "scan
"allowedActions": ["reveal", "transition:INFO_REQUESTED", "transition:APPROVED",
}
// POST /cases/:id/reveal → 200
{ "field": "nationalId", "value": "AB-1234-4417" } // Cache-Control: no-store
// GET /documents/:id/download-url → 200
{ "url": "https://storage…?X-Amz-Expires=60…", "expiresInSeconds": 60 }
4. Status state machine
Customer (owner) · ≥1
document
Team (assignee)
Team · message required
Customer · response
provided
Team · reason Team · reason
Admin Admin
Admin · reopen reason
DRAFT
SUBMITTED
IN_REVIEW
INFO_REQUESTED APPROVED REJECTED
CLOSED
From To Allowed role Condition
DRAFT SUBMITTED Customer
(owner)
Required fields valid, ≥ 1
document
SUBMITTED IN_REVIEW Team (assignee) Case is assigned
IN_REVIEW INFO_REQUESTED Team (assignee) Message to customer required
INFO_REQUESTED IN_REVIEW Customer
(owner)
Response or new document
IN_REVIEW APPROVED /
REJECTED
Team (assignee) Decision reason required
APPROVED /
REJECTED
CLOSED Admin —
CLOSED IN_REVIEW Admin Reopen reason (audited)
Implement as a pure function over a transition table ( cases/state-machine.ts ) with unit tests for
every allowed and every disallowed pair. Wrong role → 403; right role, wrong status → 409.
5. Data model
prisma
model User {
id String @id @default(uuid())
email String @unique // PII, lower-cased
passwordHash String // Secret (Argon2id)
role Role // CUSTOMER | TEAM | ADMIN
isActive Boolean @default(true)
createdAt DateTime @default(now())
lastLoginAt DateTime?
}
model Session {
id String @id @default(uuid())
userId String
tokenHash String @unique // SHA-256(token)
expiresAt DateTime
lastSeenAt DateTime
ip String?
userAgent String?
}
model Case {
id String @id @default(uuid())
ownerId String
assignedToId String?
status Status @default(DRAFT)
fullName String // PII
dateOfBirth DateTime // PII
phone String // PII
address Json // PII
nationalIdEnc String // Sensitive: v1:iv:ct:tag
nationalIdLast4 String
reason String // PII (free text)
createdAt DateTime @default(now())
updatedAt DateTime @updatedAt
}
model CaseNote { id String @id @default(uuid()) caseId String authorId Strin
model StatusChange { id String @id @default(uuid()) caseId String from Status to
model BreakGlassGrant{ id String @id @default(uuid()) caseId String adminId String
model Document {
11 — Backend Implementation Rules (Non-negotiables)
Author: Asad · Applies to: every backend PR
These rules summarise the architecture for day-to-day coding. Asad reviews every backend PR
against them. A PR that breaks one is not merged until it is fixed or an ADR is approved.
 
id String @id @default(uuid())
caseId String
uploaderId String
storageKey String @unique // cases/{caseId}/{uuid}
mimeType String
sizeBytes Int
sha256 String
originalNameSanitised String
scanStatus ScanStatus @default(PENDING)
createdAt DateTime @default(now())
}
model AuditEvent { // append-only
id String @id @default(uuid())
at DateTime @default(now())
actorId String?
actorRole Role?
action AuditAction
resourceType String
resourceId String?
outcome Outcome // ALLOW | DENY
reason String?
ip String?
requestId String
}
Rule Requirement
R1 Every route is authenticated unless on the public allowlist: /auth/register , /auth/login ,
/health .
R2 Every input (params, query, body) is parsed by a strict schema from packages/schemas before
use.
R3 Authorization only through packages/policy : loadAuthorizedCase() for single resources,
scoped repository queries for lists. No inline role checks in controllers.
R4 Owner, actor and role always come from req.user , never from the request.
R5 Unreadable resources → 404; readable-but-forbidden actions → 403; both write ACCESS_DENIED .
R6 Every state change and its audit event are written in one DB transaction; sensitive reads (reveal,
download URL) fail closed if audit fails.
R7 Responses are built from role-specific DTOs; never return a Prisma model directly.
R8 Never log bodies, tokens, cookies, PII or sensitive values; use only the logger's allowlisted fields.
R9 Secrets only through config (validated env). No secret literals in code, tests or fixtures; tests
generate values.
R10 Files: magic-byte check, random keys, private bucket, signed URLs ≤ 60 s, never stream user files
from the app origin.
R11 No new endpoint without: a row in 10, a policy rule, a schema and at least one attack test from QA.
R12 No new data field without a classification entry (Saboor) and a masking decision (Asad).
Asad's PR review checklist
Which trust boundary does this change touch, and is the boundary control present?
Is the route listed in the API contract with the right policy action?
Can a different customer or an unassigned team member reach this data by changing an ID?
Are new fields classified, masked in the right views and excluded from logs?
Are audit events written with the correct action name, in the same transaction?
Are errors mapped to the error contract without leaking internals?
Is there a test that fails if the control is removed?
Anti-patterns to reject in review
12 — Secure SDLC & CI Pipeline
Owner: Junaid · Reviewer: Asad
 
ts
// ✘ trusting the client
await prisma.case.create({ data: { ...req.body } }); // mass assignm
await prisma.case.findUnique({ where: { id: req.params.id } }); // no authz → I
if (req.body.role === "ADMIN") { … } // role from cl
// ✘ leaking
logger.info({ body: req.body }, "case created"); // PII in logs
res.status(500).json({ error: err.stack }); // internals in
return res.json(caseRow); // raw row incl
// ✔ correct shape
const input = CreateCase.parse(req.body);
const c = await caseService.create(req.user, input); // ownerId = re
return res.status(201).json(toCustomerView(c));
CI checks (every PR, all must pass to merge)
Check Tool (suggested) Fails the build when
Secret scanning gitleaks + GitHub secret scanning with
push protection
Any credential pattern is committed
SAST CodeQL (free on public repos) and/or
Semgrep
High-severity findings
Dependency
scanning
npm audit / osv-scanner +
Dependabot
High or critical known vulnerabilities
Container scan Trivy on built images Critical OS / library vulnerabilities
Lint & types ESLint (with security plugin) + tsc --
strict
Errors
Unit & API tests Vitest/Jest + Supertest Any failure
Security attack
suite
tests/security/* Any control can be bypassed
Client bundle
check
Custom script Secret-like strings or non-public env
names in the frontend build
Example workflow skeleton
yaml
Pin every third-party action to a full commit SHA, not a tag.
Repository process
Branch protection on main : PR required, 1 approval, all checks green, no force-push.
CODEOWNERS : Asad must approve changes to packages/policy , apps/api/src/auth ,
apps/api/src/crypto , .github/workflows .
PR template with the security checklist (.github/pull_request_template.md).
Small PRs: one module per PR, each with tests.
Dependabot weekly; security updates reviewed within 2 working days.
SECURITY.md and private vulnerability reporting enabled.
 
# .github/workflows/ci.yml
name: ci
on: [pull_request, push]
permissions:
contents: read # least privilege by default
jobs:
secrets:
runs-on: ubuntu-latest
steps:
- uses: actions/checkout@<pinned-sha>
with: { fetch-depth: 0 }
- uses: gitleaks/gitleaks-action@<pinned-sha>
test:
runs-on: ubuntu-latest
services:
postgres: { image: postgres:16, env: { POSTGRES_PASSWORD: ci-only-generated
steps:
- uses: actions/checkout@<pinned-sha>
- run: npm ci
- run: npm run lint && npm run typecheck
- run: npm audit --audit-level=high
- run: npm test
- run: npm run test:security
- run: npm run build && npm run check:bundle
codeql:
permissions: { contents: read, security-events: write }
# github/codeql-action init + analyze (pinned)
container:
# build images, run Trivy with --severity CRITICAL --exit-code 1
Secure SDLC stages
Stage Practice
Plan Classify new data; update data flows; threat-model new boundaries
Design ADR for security-relevant decisions
Build Follow R1–R12; shared schemas and policy
Review PR checklist; CODEOWNERS on sensitive code
Test Attack tests per control; regression test per fix
Release All CI checks green; release checklist
Operate Audit review; dependency updates; secret rotation
Part C — Team Playbooks
Team Overview
Person Role Owns Playbook
Saboor Founder & Head of
Delivery
Product context, classification, responsibility
boundaries
saboor.md
Asad Principal Product
Engineer
Architecture, data flow, trust boundaries, access
control, security approach, final review
asad.md
Junaid Senior Full-Stack
Product Engineer
Backend: authz, isolation, validation, audit,
logging, secrets, CI
junaid.md
Hassan Frontend Product
Engineer / UI/UX
Permission-aware UI, sessions, document UX,
masking, no client leakage
hassan.md
Asad-ulHaq
Product Delivery
Manager & QA Lead
Acceptance criteria and adversarial testing asad-ulhaq.md
How the work connects
Everyone also writes docs/learning-notes/<name>.md (template in ../learningnotes/README.md).
Asad — Principal Product Engineer
Owns: architecture · data-flow mapping · trust boundaries · access-control design · security approach
· final technical review
Mission
Design the system so that unauthorized data access is structurally hard, and give the team a
specification precise enough that backend, frontend and tests can be built in parallel without
guessing.
What I will do
Own the architecture specification: 03, 04, 05, 06, 09, 10, 11.
Write the ADRs and the ASVS mapping.
Design the packages/policy API and the role-specific DTO views; pair with Junaid on the
first implementation.
Review every PR touching auth, policy, documents, crypto, logging or CI (CODEOWNERS).
Give final technical sign-off before the demo and before the repo goes public.
How I will do it (step by step)
1. Draw the system context — actors (Customer, Team, Admin, CI, future vendors) and
components; data-flow diagram with TB1–TB4.
2. Map data flows — for each use case (DF-1 to DF-6): every step, the boundary crossed, the data
class, the required control.
3. Threat-model each boundary with STRIDE-lite; every threat maps to a control and a QA test
ID.
4. Design access control — action catalogue, RBAC + ABAC rules, access matrix, the 404/403
rule, masking views.
5. Specify the security approach — pipeline order, error contract, sessions, encryption, rate
limits, audit catalogue, logging, config.
findings
findings
risk status
Saboor
classification + context
Asad
architecture spec
Junaid
backend API + CI
Hassan
frontend
Asad-ul-Haq
acceptance criteria + attack
tests
6. Record decisions as ADRs — ADR-001 stack, ADR-002 authorization model, ADR-003 file
storage, ADR-004 field encryption.
7. Hand over — Monday 4 pm walkthrough with Junaid, Hassan and Asad-ul-Haq. Answer
questions in PR threads, not private chat, so decisions stay in the repo.
8. Review against R1–R12 and the PR checklist; Wednesday mid-week review focused on
authorization and data handling.
9. Close the loop — Thursday: ASVS mapping, triage QA findings by severity. Friday morning:
sign-off.
Day by day
Day Focus
Monday Context, data-flow diagram, trust boundaries, access matrix, ADR-001/002; 4 pm handover
walkthrough
Tuesday Threat model; review schema, auth and policy PRs; pair with Junaid on
loadAuthorizedCase()
Wednesday Mid-week security review; ADR-003/004; review documents, crypto and logging PRs
Thursday ASVS mapping; triage QA bugs; review admin and break-glass; RLS stretch decision
Friday Final sign-off; present architecture and data flow at the demo
Inputs and handoffs
From Saboor: data classification and sensitive-data answers → drive masking and encryption
decisions.
To Junaid: the spec, policyAPI, DTO views, rules R1–R12.
To Hassan: API contract, allowedActions , masking views, session and CSP rules.
To Asad-ul-Haq: threat model and control list to turn into tests.
Done when
Every route in the API contract has a policy action, a schema, an audit action and at least one
test.
Docs 03–06, 09–11, fourADRs and the ASVS mapping are merged.
No open Critical/High QA findings at Friday sign-off.
Junaid — Senior Full-Stack Product Engineer
Owns: backend implementation — authorization, resource isolation, validation, audit logs, safe
logging, secrets handling, CI security checks
Mission
Build the backend API exactly to the architecture contract, so every security claim in the docs is true
in code and proven by tests.
Your spec: 03 · 04 · 06 · 09 · 10 · 11 rules R1–R12 · 12
What I will do
Authentication, sessions, the policy module, scoped repositories and role-specific DTOs.
Input validation, error contract, rate limits and security headers.
Document service (inspection, private storage, signed URLs), field encryption and the reveal
flow.
Audit logging (same transaction) and redacted application logging.
Secrets handling (env schema, .env.example ) and the CI security pipeline.
How I will do it (step by step)
1. Scaffold safely first — monorepo, Docker Compose (Postgres, MinIO, API, web), .gitignore
for env files, gitleaks in CI from the first commit.
2. Config before features — env.schema.ts ; the app refuses to boot with missing or placeholder
secrets.
3. Pipeline skeleton in mandatory order — request ID → headers/CORS → body limits → rate
limit → auth → Origin check → validation → handler → error handler.
4. Data layer — Prisma schema from 10; create sf_app and sf_migrator DB users and the audit
grants.
5. Auth — Argon2id, hashed session tokens, cookie attributes, logout and invalidation rules, login
rate limits.
6. Policy — implement can() from the access matrix with unit tests for every role × action;
then loadAuthorizedCase() and scoped list queries.
7. Cases — CRUD with strict schemas, nationalId encryption, DTO views with masking and
allowedActions ; state machine as a pure function over a transition table.
8. Documents — upload (limits, magic bytes, random key, SHA-256, scanner stub), download
URL (authz, 60 s, attachment), audit events.
9. Audit and logging — closed action enum; same-transaction writes; pino with allowlisted fields
and redact paths; canary log test.
10. Admin — assignment, user management (no self-role change), break-glass grants with expiry,
audit query with filters and pagination.
11. CI — CodeQL/Semgrep, dependency audit, Dependabot, Trivy, security test job; actions pinned
to SHAs; read-only token permissions.
12. Small PRs — one module each, with tests and the PR security checklist filled in.
Build order for Hassan (unblock the frontend early)
/auth/* + /me → GET/POST/PATCH /cases → documents → transitions → reveal → /admin/*
Day by day
Day Focus
Monday Scaffold, Docker Compose, env schema, Prisma schema v1, CI with gitleaks
Tuesday Pipeline middleware, auth and sessions, policy module + unit tests, case CRUD with scoped
queries
Wednesday Documents (upload/download), field encryption, reveal, audit service, redacted logger
Thursday State machine, admin endpoints, break-glass, full CI security jobs, fix QA findings
Friday Fix remaining findings, green pipeline, tag v0.1.0 , demo backend and CI
Inputs and handoffs
From Asad: this specification; review on every security-relevant PR.
To Hassan: endpoints in the build order above, plus seeded demo users.
To Asad-ul-Haq: loginAs(role) helper, seed fixtures, log capture for tests.
Done when
All endpoints in the API contract are implemented and follow R1–R12.
Policy unit tests cover every role × action; all AC-01..AC-22 pass in CI.
CI blocks merges on secret, SAST, dependency, container or security-test failures.
Hassan — Frontend Product Engineer / UI/UX
Owns: permission-aware frontend behaviour · session handling · secure document workflows ·
masking / sensitive-data presentation · no client-side leakage
Mission
Build a UI that makes the secure path the easy path: it reflects the server's permission decisions,
presents sensitive data carefully, and leaks nothing about secrets or internals to the browser.
Your spec: 03 §6 · 06 §7 masking views · 09 error contract · 10 API contract
What I will do
Customer, Team Member and Admin experiences.
Session handling with cookies only, idle-timeout UX and clean logout.
Masking, the reveal-with-reason flow, secure document upload/download.
Ensure no secrets, internal URLs, stack traces or PII leak through the bundle, console, analytics
or error pages.
How I will do it (step by step)
1. API client — one wrapper using credentials: 'include' ; no tokens in
localStorage/sessionStorage; on 401 clear all cached data and redirect to login.
2. Route guards from /me — load the user once; gate routes by role for usability; rely on the API
for enforcement.
3. Use allowedActions — show buttons only when the API allows the action; never reimplement policy in the UI.
4. Masking — display masked values as received; the reveal dialog requires a reason, shows the
value for 30 seconds, then re-masks and drops it from state/cache.
5. Uploads — client-side type/size checks (UX only), progress indicator, friendly errors for
413/415/409; no inline preview of untrusted files.
6. Downloads — request a fresh signed URL on each click and open it immediately; never store or
display the URL.
7. Errors — map the error contract to friendly messages; 404 and 403 pages reveal nothing about
whether a record exists; show requestId for support.
8. Hardening — strict CSP in Next.js config; no dangerouslySetInnerHTML with user data; only
NEXT_PUBLIC_* config; production source maps off; no PII in console logs or analytics.
9. Bundle-leak check — with Junaid, a CI script that scans the built bundle for secret-like strings
and non-public env names.
10. Admin UX — break-glass requires a reason and shows a visible countdown banner; audit
viewer highlights break-glass and denied events.
Screens
Role Screens
Customer Login/register · My cases · Case form (draft) · Case detail (status history, documents,
respond to info request)
Team
Member
Assigned cases · Case review (masked fields, reveal, documents, notes, transitions)
Admin Users · Case assignment · Audit log viewer · Break-glass dialog
All Not found / forbidden · Session expired · Error with requestId
Day by day
Day Focus
Monday Scaffold, layout, auth screens, API client, session handling
Tuesday Customer dashboard, case form with validation hints, /me route guards
Wednesday Upload/download UX, masked fields, reveal dialog, Team Member assigned-cases view
Thursday Admin console (users, assignment, audit viewer, break-glass), CSP, bundle-leak check
Friday Polish, fix QA findings, run the role walkthrough in the demo
Inputs and handoffs
From Asad: API contract, masking views, allowedActions , session and CSP rules.
From Junaid: endpoints and seeded demo accounts.
To Asad-ul-Haq: UI states to test (expired session, forbidden page, reveal timeout, upload
errors).
Done when
No auth token is readable by JavaScript; logout and expiry fully clear client state.
Every action button is driven by allowedActions ; sensitive values masked by default.
AC-17 and AC-18 pass; CSP active in the production build.
Asad-ul-Haq — Product Delivery Manager & QA Lead
Owns: security acceptance criteria · adversarial testing of authorization bypass, cross-user access,
admin restrictions, private-file access, logging exposure and other misuse cases
Mission
Prove the controls work by trying hard to break them, and turn every attack into an automated test
that keeps protecting the product.
Your spec: 05 threat model · 06 access control · 07 acceptance criteria · 09 error contract
What I will do
Write the security acceptance criteria (07) from the architecture and threat model.
Build the automated attack suite in tests/security/ (AC-01..AC-22).
Run manual adversarial testing and record evidence.
Track findings to closure and lead the live "break it" demo segment.
Keep the delivery board honest: a control is done only when its attack test is green in CI.
How I will do it (step by step)
1. Derive criteria — for every control in the data flows and threat model, write Given/When/Then
with an AC ID.
2. Set up fixtures — Customers A and B, Team T1 (assigned) and T2 (not assigned), Admin X,
cases in each status with documents.
3. Build helpers — loginAs(role) , captureLogs() , canary values for leakage tests.
4. Write tests before features finish — IDOR and mass-assignment tests on Tuesday should fail
red first, then go green when Junaid's code lands.
5. Manual testing with browser dev tools and an intercepting proxy (OWASP ZAP or Burp Suite
Community): replay requests with swapped IDs, edited bodies, removed cookies, altered
Origin headers, replayed signed URLs.
6. Check outputs, not only status codes — response bodies for unmasked data, logs for canaries,
the audit log for expected events.
7. Record evidence per test in ../qa/test-log.md: request, response, screenshot, expected vs actual.
8. Report findings as GitHub issues with severity, steps to reproduce and the AC ID.
9. Regression rule — every fix includes a test that would have caught it.
10. Prepare the demo — 5–6 scripted live attacks plus the CI suite run.
Attack ideas checklist (beyond AC-01..22)
Change IDs in every path, query and body parameter
Replay a request after the case changed status
Call admin routes as Team and Customer
Upload a polyglot file (valid PNG header + script)
Double-submit transitions quickly (race)
Very long strings, unicode, null bytes in every text field
Check Cache-Control on reveal responses
Look for PII in browser storage, URLs, page titles and analytics calls
Day by day
Day Focus
Monday Acceptance criteria v1, fixtures plan, test harness setup
Tuesday IDOR, list-scoping and mass-assignment tests (AC-01..AC-05)
Wednesday Upload abuse, signed-URL expiry, log and error leakage (AC-10..AC-14); exploratory
session
Thursday Status, admin, sessions, XSS, CI checks (AC-06..AC-09, AC-15..AC-22); file bugs
Friday Verify fixes, final run, lead the "break it" demo
Inputs and handoffs
From Asad: threat model, access matrix, error contract.
From Junaid: test helpers, fixtures, log capture.
From Hassan: UI states to verify.
To everyone: short daily QA status — green / red / blocked.
Done when
AC-01..AC-22 are automated and green in CI.
Test log with evidence is in the repo; every finding closed or explicitly accepted byAsad.
The demo attack script runs without surprises.
Saboor — Founder & Head of Delivery
Owns: product context · sensitive-data questions · data-classification requirements · client /
DevStitch / vendor responsibility boundaries
Mission
Make sure we are protecting the right data for the right reasons, and that responsibilities between
the client, DevStitch and vendors are explicit.
What I will do
Write the product context: who uses SecureFlow, what they submit and why it is sensitive.
Produce the data-classification requirements and answer the sensitive-data questions.
Document responsibility boundaries.
Own the public-release decision and the business story in the demo.
How I will do it (step by step)
1. Run a 45-minute classification workshop on Monday with Asad: walk through every field,
assign a class and retention period.
2. Challenge data minimisation — for each sensitive field: do we need it, at what precision, for
how long?
3. Write the responsibility matrix using real engagement scenarios (who grants prod access,
who notifies on an incident).
4. List applicable regulations per industry variant (Healthcare, FinTech, SaaS) and what each
would change in the design.
5. Review masking and logging rules with Junaid and Hassan to confirm they match the
classification.
6. Prepare the demo narrative and the README introduction.
7. Run the public-release checklist with Asad before the repository is made public.
Day by day
Day Focus
Monday Product context, classification workshop, sensitive-data questions
Tuesday Finalise classification; responsibility matrix v1
Wednesday Review masking and logging decisions; regulation notes
Thursday README, demo narrative, public-release checklist
Friday Open the demo; lead the retro and Week 2 priorities
Inputs and handoffs
To Asad: classification and retention decisions that drive masking and encryption.
From Asad-ul-Haq: risk status for the go/no-go on publishing.
Done when
Docs 00–02 are merged and every data field has a class.
Responsibility matrix reviewed byAsad.
Public-release checklist signed off.
Part D — QA, Plan & Delivery
07 — SecurityAcceptance Criteria & QA Attack Matrix
Owner: Asad-ul-Haq · Inputs: 05 threat model, 06 access control, 09 security approach
Each criterion is:
1. an automated test in tests/security/ that runs in CI, and
2. a manual check with evidence (request, response, screenshot) in qa/test-log.md.
A control is accepted only when the attack fails and the expected audit event is written.
Test fixtures
Fixture Purpose
CustomerA, Customer B Cross-customer isolation
Team T1 (assigned to A's case), Team T2 (not assigned) Assignment isolation
Admin X Admin restrictions and break-glass
Cases in each status, each with 1–2 documents State machine and file tests
Canary values, e.g. NID-CANARY-93827 , canary.a@example.test Log-leakage detection
Attack matrix
ID Attack / misuse case Expected result Test file
AC01
CustomerA requests GET
/cases/{B's case id}
404; ACCESS_DENIED
audited
idor.cases.test.ts
AC02
CustomerA lists cases and pages
through all results
OnlyA's cases returned idor.cases.test.ts
AC03
CustomerA requests a download
URL for B's document
404 idor.documents.test.ts
AC04
Team T2 opens a case assigned to T1 404 idor.cases.test.ts
AC05
Customer PATCH with role ,
ownerId , status or
assignedToId
400 (unknown fields),
nothing changed
mass-assignment.test.ts
AC06
Customer moves own case
SUBMITTED → APPROVED
403; ACCESS_DENIED
audited
status-abuse.test.ts
AC07
Team member calls the assign
endpoint for themselves
403 privilegeescalation.test.ts
AC08
Admin requests a document
download URL without break-glass
403 privilegeescalation.test.ts
AC09
Admin changes own role / tries to
delete or edit an audit event
403 / no such endpoint; DB
rejects UPDATE/DELETE
privilegeescalation.test.ts
AC10
Reuse a signed download URL after
expiry
Denied by storage files.test.ts
AC11
Upload .exe renamed .pdf ; 25 MB
file; 6th file; SVG with script
Rejected (415 / 413 / 409)
with safe error
upload-abuse.test.ts
AC12
Filename ../../etc/passwd.pdf Stored under random key;
name sanitised
upload-abuse.test.ts
AC13
Search captured logs for canary
national IDs, emails, passwords,
tokens, cookies
Zero matches log-leakage.test.ts
ID Attack / misuse case Expected result Test file
AC14
Malformed JSON, invalid UUID,
forced DB error
Error contract only; no
stack, SQL or paths
error-leakage.test.ts
AC15
Use session cookie after logout or
after expiry
401 session.test.ts
AC16
20 failed logins in one minute 429 after limit; generic
message throughout
session.test.ts
AC17
Inspect frontend bundle and
network responses for secrets /
unmasked data
None found bundle-leak.test.ts +
manual
AC18
Stored XSS in reason / notes Rendered as text; CSP
blocks inline script
Playwright xss.spec.ts
AC19
Commit a fake AWS key in a PR CI fails (gitleaks) CI evidence
AC20
Add a dependency with a known
critical CVE
CI fails CI evidence
AC21
Deactivated user keeps using an
existing session
401 session.test.ts
AC22
Reveal national ID without a reason;
then with a reason
400; then value returned +
FIELD_REVEALED with
reason
reveal.test.ts
Given / When / Then format (example)
gherkin
Scenario: AC-01 Customer cannot read another customer's case
Given Customer A is logged in
And Customer B owns case "case-B-1"
When Customer A sends GET /cases/case-B-1
Then the response status is 404
And the response body does not contain any field of case-B-1
And an audit event ACCESS_DENIED exists with actor A and resource case-B-1
Severity rubric for findings
Severity Definition Rule
Critical Cross-user data access, auth bypass, secret exposure Blocks demo and
publishing
High Privilege escalation, PII in logs, missing audit for sensitive
action
Must fix this week
Medium Missing rate limit, weak validation without proven impact Fix or accept with ADR
Low Hardening, header tweaks Backlog
Regression rule: every fix includes a test that would have caught it.
08 — OWASP ASVS Mapping (Level 1 starter)
Owner: Asad · Updated: Thursday of Week 1
Map each area to the current ASVS release by requirement ID (add the IDs in the first column as you
go). This table starts from areas, so it stays valid regardless of chapter renumbering between ASVS
versions.
ASVS area Requirement
IDs
SecureFlow control Evidence
Architecture, design &
threat modelling
Trust boundaries, data flows, threat model docs/03, 04,
05
Authentication Argon2id, rate limits, generic errors, no
enumeration
auth/ , AC16
Session management HttpOnly/Secure/SameSite cookie, idle +
absolute timeout, invalidation on logout/role
change
AC-15, AC21
Authorization / access
control
Central policy, scoped queries, 404 on deny, no
mass assignment, deny by default
AC-01 – AC09
Validation,
sanitisation &
encoding
Strict Zod schemas, output DTOs, CSP AC-05, AC14, AC-18
Data protection &
cryptography
Classification, AES-256-GCM field encryption,
masking, reveal audit
docs/01, AC22
Files & resources Size/type/magic-byte checks, private bucket,
signed URLs, random keys
AC-10 – AC12
Error handling,
logging & audit
Error contract, redaction, append-only audit AC-13, AC14
Configuration &
secrets
Validated env, no secrets in repo or bundle, CI
scanning
AC-17, AC19, AC-20
Secure build &
dependencies
SAST, dependency & container scanning,
pinned actions
docs/12
OWASP principles we applied
Principle How
Least privilege Role matrix, sf_app DB user, scoped storage keys, read-only CI token
Deny by default Policy default: false ; authenticated-by-default routes
Defence in depth Policy + scoped queries + (optional) RLS; UUIDs + authz
Fail securely Reveal fails closed if audit fails; generic errors
Complete mediation Authorization on every request, from DB-loaded resources
Separation of duties Team reviews, Admin assigns/closes, nobody edits audit
Keep security simple One policy function, one pipeline order
Week 1 Plan — Secure Engineering Foundation
Objective
Build SecureFlow, a small SaaS-style intake system with three roles (Customer, Team Member,
Admin), and demonstrate on Friday that it is secure against unauthorized data access and follows the
Week 1 concepts.
Guiding principle: feature depth is not the goal — provable security is. If a control has no attack
test that fails when the control is removed, it is not done.
Week 1 topics → where they live
# Topic Doc
1 Data classification 01
2 Data-flow mapping and trust boundaries 04
3 Authentication vs authorization 06 §1
4 RBAC / ABAC and least privilege 06
5 Server-side authorization and resource ownership 06 §5, 11
6 Secure API design and input validation 10, 09 §1
7 Secrets management and environment separation 09 §8, 03 §7
8 Sensitive-data logging, redaction, audit trails 09 §6–7
9 Secure file upload/download 09 §5
10 Production vs development data access 09 §10
11 Secure SDLC: PR review, scanning, SAST, CI 12
12 OWASP ASVS / principles 08
Day-by-day plan (whole team)
Monday — Foundations & design
Who Tasks
Saboor Product context; classification workshop; sensitive-data questions; responsibility matrix v1
Asad Architecture & data-flow diagram; trust boundaries; access matrix; ADR-001, ADR-002; 4
pm handover
Junaid Monorepo scaffold, Docker Compose (API, DB, MinIO), Prisma schema v1, env schema, CI
with gitleaks
Hassan Frontend scaffold, layout, login/register, API client with cookie sessions
Asad-ulHaq
Acceptance criteria v1; attack-test plan; fixture design
Tuesday — Auth & isolation
Who Tasks
Asad Threat model; review schema/auth/policy PRs; pair on loadAuthorizedCase()
Junaid Auth (Argon2id, sessions, rate limit); policy module + unit tests; case CRUD with scoped
queries; schemas
Hassan Customer dashboard and case form; /me route guards
Asad-ulHaq
IDOR and mass-assignment tests first (red → green)
Saboor Finalise classification; review masking rules
Wednesday — Documents, masking, audit
Who Tasks
Junaid Upload (type/size/magic bytes), private bucket, signed URLs; nationalId encryption +
reveal; audit; log redaction
Hassan Upload/download UX; masked fields and reveal dialog; Team assigned-cases view
Asad-ulHaq
Upload abuse, signed-URL expiry, log/error leakage tests; exploratory session
Asad Mid-week security review; ADR-003, ADR-004
Saboor Regulation notes; review logging decisions
Thursday — Status, admin, hardening
Who Tasks
Junaid State machine; admin assign/users/audit API; break-glass; CodeQL/Semgrep, dependency
& Trivy jobs
Hassan Admin console; CSP; bundle-leak check
Asad-ulHaq
Full attack pass; file bugs with severity
Asad ASVS mapping; triage; final technical review
Saboor README, demo narrative, public-release checklist
Friday — Fix, verify, demo
Who Tasks
All Morning: fix findings; full CI + attack suite; tag v0.1.0
All Afternoon: demo and retro; agree Week 2 backlog
Friday demo script (45 min)
Time Segment Presenter
5 min Why this project; context; classification; responsibility boundaries Saboor
10
min
Architecture, data-flow diagram, trust boundaries, policy module, keyADRs Asad
10
min
Live walkthrough Customer → Team → Admin: masking, reveal, break-glass,
audit log
Hassan &
Junaid
10
min
Live "break it": IDOR, mass assignment, status abuse, file abuse, log search; CI
attack suite green
Asad-ul-Haq
5 min CI: secret scan blocking a planted key; SAST and dependency results Junaid
5 min Lessons learned, open risks, Week 2 plan All
Definition of Done
AC-01..AC-22 pass as automated tests in CI.
Every route goes through authentication, schema validation and the policy module.
Every field in the data model is in the classification register.
No PII or secrets in application logs (AC-13 green).
CI runs secret scanning, SAST, dependency scan, container scan, tests and the attack suite
on every PR.
Docs complete: 00–12, ≥ 4 ADRs, checklists, five sets of learning notes.
A new developer can clone and run with one command using only the README.
Public-release checklist signed off byAsad and Saboor.
Roadmap: Weeks 2–4
Week Theme Additions
2 Identity hardening
& AI safety
MFA (TOTP), password reset, real malware scanning (ClamAV), "AI case
summary" sending redacted data to an LLM vendor — prompt injection via
documents, PII minimisation, vendor boundary
3 Multi-tenancy &
infrastructure
Tenant isolation + tests, Postgres RLS, IaC with secure defaults, KMSmanaged keys, backups and retention jobs
4 Mobile, operations
& reuse
Mobile client on the same API, monitoring/alerting on audit events,
incident runbook, ASVS Level 2 gap review, extract the reusable DevStitch
checklist pack
Risks & mitigations
Risk Mitigation
Scope creep into features instead of
controls
Freeze features Monday; new feature needs a security reason
Authz checks scattered and
inconsistent
Single policy module; CODEOWNERS; review checklist
Attack tests written last and skipped QA writes them Tue–Wed; CI gates merge
Secrets or real data leak into a public
repo
Push protection from day 1; history scan before publishing;
synthetic data only
Time lost on infrastructure Docker Compose only in Week 1
Learning stays in people's heads Learning notes and ADRs are part of Definition of Done
QA Test Log — Evidence
Owner: Asad-ul-Haq · One entry per manual check. Attach screenshots under docs/qa/evidence/
using synthetic data only.
AC Date Tester Build / commit Result Evidence Issue
AC-01 ☐ Pass ☐ Fail
AC-02 ☐ Pass ☐ Fail
AC-03 ☐ Pass ☐ Fail
Entry template
Part E — Architecture Decision Records
ADR-001: Technology stack
Status: Accepted
Date: Week 1, Monday
Deciders: Asad (with Junaid, Hassan)
Context
We need a stack the whole team can read and review within one week, that makes trust boundaries
visible, and that runs locally with one command for reviewers of a public repo.
Decision
TypeScript end to end: Next.js frontend, separate NestJS/Express API, PostgreSQL via Prisma,
MinIO (S3-compatible) for files, Zod for shared schemas, pino for logging, Docker Compose locally,
GitHub Actions for CI.
markdown
### AC-XX — <title>
- Date / tester / commit:
- Request:
```http
GET /cases/<id> HTTP/1.1
Cookie: sf_session=<redacted>
```
- Response (status + relevant body, redacted):
- Expected:
- Actual:
- Audit event observed: yes / no — <action>
- Result: Pass / Fail
- Issue link:
Alternatives considered
Option Pros Cons
Next.js full-stack (API
routes only)
Fewer moving parts Browser/server boundary less visible; easy to leak
server code into client
Python (FastAPI)
backend
Strong typing via
Pydantic
Two languages for a five-person team in one week
Firebase / BaaS Fast Hides the authorization layer we are trying to learn
Security consequences
Separate API makes TB1→TB2 explicit and testable with Supertest.
Shared Zod schemas prevent frontend/backend validation drift.
Prisma parameterises queries by default (SQL injection risk limited to raw queries, which are
banned without review).
S3-compatible storage lets us practise signed URLs exactly as in AWS.
ADR-002: Central policy module with RBAC + ABAC
Status: Accepted
Date: Week 1, Monday
Deciders: Asad, Junaid
Context
The most common serious vulnerability in SaaS products is broken access control (IDOR, missing
ownership checks). Role checks scattered across controllers drift and get forgotten on new
endpoints.
Decision
All authorization decisions go through one pure function can(user, action, resource,
ctx) in packages/policy .
RBAC defines what a role may do; ABAC attributes (owner, assignee, status, active break-glass)
decide whether it applies to this resource.
Single resources are loaded with loadAuthorizedCase() ; lists use scoped queries.
Invisible resources return 404; visible-but-forbidden actions return 403; all denials are audited.
The same function computes allowedActions for the frontend.
Optional Postgres RLS mirrors the rules as defence in depth.
Alternatives considered
Option Pros Cons
Inline checks per controller Quick Inconsistent, easy to miss, hard to review
External policy engine (OPA /
Cedar)
Powerful,
auditable
Too much new tooling for Week 1; revisit for multitenancy
RLS only Enforced in DB Hard to express transitions and break-glass; errors
surface late
Security consequences
One place to review; CODEOWNERS on packages/policy .
Unit tests for every role × action; AC-01..AC-09 test the integrated behaviour.
Risk: a route that forgets to call the policy. Mitigation: R3, PR checklist, attack tests per
endpoint (R11).
ADR-003: Private object storage with signed URLs
Status: Accepted
Date: Week 1, Wednesday
Deciders: Asad, Junaid, Hassan
Context
Customers upload sensitive documents (IDs, bank statements, medical reports). Files must never be
publicly reachable, guessable, or served in a way that lets malicious content execute in our origin.
Decision
Store files in a private S3-compatible bucket (MinIO locally) under random keys
cases/{caseId}/{uuid} .
Upload goes through the API, which checks authorization, size, count, extension and magic
bytes, sanitises the name and records SHA-256.
Download: the API checks authorization, then returns a signed URL valid ≤ 60 s with ContentDisposition: attachment ; the browser fetches directly from storage.
A ScannerPort interface gates downloads on scanStatus = CLEAN (stub in Week 1, ClamAV
in Week 2).
Alternatives considered
Option Pros Cons
Stream files through the
API
Full control, no
URLs
API load; risk of serving untrusted content from our
origin
Store files in the database Simple backup Bloats DB; poor fit for large binaries
Long-lived or public URLs Simple Leaked URL = permanent data leak
Security consequences
A leaked URL is useful for ≤ 60 s; every issuance is audited.
Storage credentials never reach the browser.
Tests: AC-03, AC-08, AC-10, AC-11, AC-12.
ADR-004: Application-level encryption for nationalID
Status: Accepted
Date: Week 1, Wednesday
Deciders: Asad, Junaid, Saboor
Context
National ID / account numbers are classified Sensitive. Disk-level encryption alone does not protect
against a leaked DB backup, an over-broad query, or someone with read access to the DB.
Decision
Encrypt nationalId in the application with AES-256-GCM before it reaches the DB.
32-byte key from FIELD_ENCRYPTION_KEY , stored outside the DB and different per
environment.
Random 12-byte IV per value; AAD = case ID; stored as v1:<iv>:<ciphertext>:<tag> for keyversion rotation.
Store nationalIdLast4 separately so masked views never decrypt.
Only the reveal service decrypts, and only after authorization and a successful audit write.
Alternatives considered
Option Pros Cons
Postgres pgcrypto In-DB functions Key passes through SQL; can appear in DB
logs
Cloud KMS envelope
encryption
Best practice for
production
Needs cloud setup; planned for Week 3
No field encryption Simpler DB read access = all IDs exposed
Security consequences
DB dump alone does not expose national IDs.
Key management becomes critical → rotation checklist; Week 3 moves the key to KMS.
Test: AC-22 (reveal audited), plus a unit test that ciphertext from case A fails to decrypt under
case B's AAD.
ADR Template
An ADR captures one significant decision: the context, the choice, the alternatives and the
consequences. Write one whenever a decision affects security, data handling or the API contract, or
whenever the implementation deviates from the spec.
ADR Title Status
ADR-001 Technology stack Accepted
ADR-002 Central policy module with RBAC + ABAC Accepted
ADR-003 Private object storage with signed URLs Accepted
ADR-004 Application-level encryption for national ID Accepted
Template
markdown
Part F — Checklists & Templates
Checklist — PR Security Review
Use on every PR. Copy into the PR description (the PR template already includes the short version).
Access control
Every new/changed route is in 10-api-contract.md
Route goes through loadAuthorizedCase() or a scoped list query
Owner/actor/role come from req.user , not the request
404 for invisible, 403 for forbidden; ACCESS_DENIED audited
Tried: can another customer / an unassigned team member reach this by changing an ID?
Input and output
Strict schema for params, query and body
Response built from a role-specific DTO (no raw rows)
Error responses follow the error contract; no stack, SQL or paths
Data handling
New fields classified in 01 and masked in the right views
# ADR-00X: <title>
- Status: Proposed | Accepted | Superseded by ADR-00Y
- Date: YYYY-MM-DD
- Deciders: <names>
## Context
What problem are we solving? What constraints apply (security, time, skills)?
## Decision
What we chose.
## Alternatives considered
| Option | Pros | Cons |
## Security consequences
What gets better, what new risks appear, which tests cover it.
## Other consequences
No PII, secrets, tokens or bodies in logs
Audit event written in the same transaction (correct action name)
Secrets and config
No secret literals in code, tests or fixtures
New env vars added to env.schema.ts and .env.example (placeholder values only)
Dependencies
New dependency justified, maintained, no known high/critical CVEs
Tests
A test fails if this control is removed
Bug fix includes a regression test
Checklist — Adding a New Data Field
Before a new field enters the schema:
Need: why do we need it? Could a less precise version work (year vs full date, last-4 vs full
number)?
Class: Public / Internal / PII / Sensitive / Secret — added to the field register in 01 (Saboor)
Storage: plain, hashed, encrypted, or object storage? (Asad)
Visibility: which role views include it, masked or full? Updated in 06 §7 (Asad)
Validation: schema rule with length/format limits in packages/schemas
Logging: confirmed not logged; added to redact paths if it could appear in an object
Audit: does changing or reading it need an audit event?
Retention: how long, and how is it deleted?
Vendors: does it leave our system (email, AI, analytics)? If yes, update 02
Tests: masking per role and log-leakage canary updated
Checklist — Secure File Upload & Download
Upload
Authenticated and authorised for the target resource (owner, editable status)
Size limit enforced server-side; file-count limit enforced
Extension allowlist and magic-byte check; client Content-Type ignored
SVG, HTML and other active content rejected (or sanitised and never rendered inline)
Original filename sanitised, stored separately, never used as path or key
Random storage key; private bucket; no list permission for the app credential
Hash (SHA-256) recorded
Malware scan step (or stub) gates availability
Audit upload accepted / rejected with reason code only
Download
Authorization checked against the parent resource on every request
Short-lived signed URL (≤ 60 s), Content-Disposition: attachment
URL never logged, stored or displayed
Never served from the application origin
Audit every URL issuance
Tests
Other user's document → 404 (AC-03)
Expired URL → denied (AC-10)
Renamed executable, oversized file, too many files, SVG with script → rejected (AC-11)
Path traversal filename → stored safely (AC-12)
Checklist — Safe Logging & Audit
Application logs
Structured JSON with requestId
Allowlist only: method, route template, status, latency, userId, role, error code
No request/response bodies
No passwords, tokens, cookies, Authorization headers, signed URLs
No PII (name, email, phone, address, DOB) or sensitive values (national ID, document
content)
Redact paths configured as a safety net
Stack traces only in server logs, never in responses
ORM/DB errors wrapped so query parameters are not logged
debug level disabled in production
Audit log
Action from the closed enum
Actor, role, resource, outcome, reason, IP, requestId, timestamp
Records that sensitive data was accessed, never the value
Written in the same transaction as the change
Sensitive reads fail closed if the audit write fails
Append-only at DB privilege level; no edit/delete API
Denials audited
Verification
Canary log test (AC-13) passes
Runbook — Secret Exposure & Rotation
Use when a secret is committed, logged, pasted in chat/tickets, or suspected compromised. Treat any
exposed secret as compromised — deleting the commit is not enough.
Immediately (within 1 hour)
1. Revoke / rotate the secret at its source (DB user password, storage access key, API token).
2. Deploy the new value via the secret store / environment; restart services.
3. Invalidate dependents — e.g. rotating session handling invalidates all sessions.
4. Record what, when, where it was exposed, and who was notified.
Then
5. Check for misuse — access logs for the credential during the exposure window.
6. Remove from history if committed (history rewrite + force-push with team agreement), and
confirm GitHub secret scanning alerts are closed.
7. Find the cause — why did the control (push protection, gitleaks, review) not stop it?
8. Add prevention — new gitleaks rule, checklist item, or test.
Field encryption key (special case)
1. Generate new key, set FIELD_ENCRYPTION_KEY_VERSION=v2 .
2. Deploy with both keys available for decryption; new writes use v2.
3. Run re-encryption job: decrypt with v1, encrypt with v2.
4. Remove v1 once all rows report v2: prefix.
Who to notify
Situation Notify
Any exposure Asad (technical owner), Junaid
Production / client data possibly affected Saboor → client per 02 responsibility matrix
Checklist — Making the Repository Public
Sign-off required: Asad (technical) and Saboor (business). Asad-ul-Haq confirms no open
Critical/High findings.
Content
Only synthetic data anywhere: code, fixtures, seed, screenshots, docs, test logs
No real client names, domains, people, phone numbers or emails
No internal URLs, IP addresses, cloud account IDs or personal emails (check commit author
emails too)
Client-specific notes, contracts and real checklists live in a separate private repo
Secrets
Full history scanned with gitleaks — zero findings
.env never committed; only .env.example with placeholders
Any secret ever committed has been rotated (see secret-rotation.md)
Repository settings
Secret scanning + push protection enabled
Dependabot alerts and security updates enabled
Private vulnerability reporting enabled
Branch protection on main with required checks
Actions: read-only default token; actions pinned to SHAs
Files
README states: learning reference, not certified / production-ready
SECURITY.md , LICENSE present
Docs index up to date
Sign-off
Name Date Signature
Asad
Saboor
Asad-ul-Haq (no open Critical/High)
Learning Notes Template
Each team member keeps one file: saboor.md , asad.md , junaid.md , hassan.md , asad-ulhaq.md . Copy the template below.
markdown
Security Policy
SecureFlow is a learning reference implementation maintained by DevStitch. It is not a production
system and holds only synthetic data.
Reporting a vulnerability
Please do not open a public issue for security problems.
Use GitHub's private vulnerability reporting (Security tab → "Report a vulnerability") and include:
what you found and where (file, endpoint, commit)
steps to reproduce
the impact you expect (e.g. cross-user data access, privilege escalation, data leakage)
We aim to acknowledge reports within 5 working days.
# Learning Notes — <name>
## Topic notes (Week 1)
| # | Topic | What I learned (2–3 lines) | Where it shows in SecureFlow |
|---|---|---|---|
| 1 | Data classification | | |
| 2 | Data-flow mapping & trust boundaries | | |
| 3 | Authentication vs authorization | | |
| 4 | RBAC / ABAC & least privilege | | |
| 5 | Server-side authorization & resource ownership | | |
| 6 | Secure API design & input validation | | |
| 7 | Secrets management & environment separation | | |
| 8 | Sensitive-data logging, redaction, audit trails | | |
| 9 | Secure file upload/download | | |
| 10 | Production vs development data access | | |
| 11 | Secure SDLC (PR review, scanning, SAST, CI) | | |
| 12 | OWASP ASVS / security principles | | |
## A mistake I would have made before this week
## One checklist item I propose for the DevStitch reference
## Useful links / resources
## Questions still open
Scope
In scope: code in this repository, its CI workflows and its documented configuration.
Out of scope: denial-of-service against any hosted demo, social engineering, and findings that need a
compromised developer machine.
Our own rules
No real personal data, client names or production credentials are ever committed.
Secret scanning with push protection is enabled on this repository.
Every fixed vulnerability gets a regression test in tests/security/ .
Part G — Repository Files
.env.example
bash
.gitignore
 
# SecureFlow — example configuration (LOCAL DEVELOPMENT ONLY)
# Copy to .env and replace values. Never commit .env.
# The API refuses to start in non-local environments if any secret below
# is missing, too short, or still equal to the value in this file.
NODE_ENV=development
PORT=4000
LOG_LEVEL=info # production refuses "debug"
# Database — app runs as least-privilege sf_app; migrations use sf_migrator
DATABASE_URL=postgresql://sf_app:change-me-app@localhost:5432/secureflow
DATABASE_MIGRATOR_URL=postgresql://sf_migrator:change-me-migrator@localhost:5432/s
# Field encryption (AES-256-GCM) — 32 random bytes, base64. Generate with:
# node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
FIELD_ENCRYPTION_KEY=REPLACE_WITH_32_BYTE_BASE64_KEY
FIELD_ENCRYPTION_KEY_VERSION=v1
# Object storage (MinIO locally, S3 in cloud) — bucket must be private
S3_ENDPOINT=http://localhost:9000
S3_BUCKET=secureflow-documents
S3_ACCESS_KEY_ID=change-me-access-key
S3_SECRET_ACCESS_KEY=change-me-secret-key
# Exact allowed browser origins (comma-separated). No wildcards.
CORS_ORIGINS=http://localhost:3000
# Cookies — must be true in every non-local environment
COOKIE_SECURE=false
# Frontend (public by design — never put secrets in NEXT_PUBLIC_*)
NEXT_PUBLIC_API_URL=http://localhost:4000
gitignore
.github/CODEOWNERS
.github/pull_request_template.md
node_modules/
dist/
.next/
coverage/
.env
.env.*
!.env.example
*.pem
*.key
text
# Security-sensitive areas require review by the Principal Product Engineer.
# Replace the handles below with the team's GitHub usernames.
/packages/policy/ @asad-github-username
/packages/schemas/ @asad-github-username @junaid-github-username
/apps/api/src/auth/ @asad-github-username
/apps/api/src/crypto/ @asad-github-username
/apps/api/src/audit/ @asad-github-username
/apps/api/src/documents/ @asad-github-username @junaid-github-username
/apps/web/ @hassan-github-username
/tests/security/ @asad-ul-haq-github-username
/.github/workflows/ @asad-github-username @junaid-github-username
/docs/00-product-context.md @saboor-github-username
/docs/01-data-classification.md @saboor-github-username
/docs/02-responsibility-matrix.md @saboor-github-username
markdown
Repository structure
 
## What does this PR do?
<!-- One or two sentences. Link the issue. -->
## Security checklist
- [ ] Routes are in `docs/10-api-contract.md` and use the policy module (R3)
- [ ] Inputs parsed with strict schemas (R2); owner/actor from session (R4)
- [ ] Responses use role-specific DTOs; errors follow the error contract (R7)
- [ ] New data fields classified and masked (R12)
- [ ] No PII, secrets, tokens or bodies in logs (R8)
- [ ] Audit events written in the same transaction (R6)
- [ ] No secret literals; new env vars added to schema + `.env.example` (R9)
- [ ] A test fails if this control is removed; bug fixes include a regression test
## Trust boundaries touched
<!-- TB1 Browser→API, TB2→TB3 DB, TB2→TB3 Storage, TB2→TB4 Vendors, CI -->
## How was this tested?
devstitch-secureflow-reference/
├── apps/api # Backend API (Junaid)
├── apps/web # Frontend (Hassan)
├── packages/policy # can(user, action, resource)
├── packages/schemas # shared Zod schemas
├── tests/security # AC-01..AC-22 (Asad-ul-Haq)
├── docs/ # 00–12, adr/, checklists/, team/, plan/, qa/, learningnotes/
├── .github/ # workflows, CODEOWNERS, PR template
├── .env.example .gitignore SECURITY.md LICENSE README.md