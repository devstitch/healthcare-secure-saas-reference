# H13 — Healthcare API Contract & Data Model

All endpoints use Week 1's `withApi()` pipeline, error contract, strict schemas and DTO rules. **No endpoint exists unless it is listed here or in [docs/10 §1](../10-api-contract.md).** Every PHI read writes an audit event before returning data — **including lists and search results**: any response that contains a patient identifier (name, MRN, DOB) or patient-linked operational data (e.g. an appointment time) writes `PHI_LISTED` for each patient in the response (R18). The only audit-free reads are ones that return no PHI (e.g. `/api/me`, `/api/health`).

## 1. Endpoints

| Method & path | Purpose | Allowed (policy action) | Audit |
|---|---|---|---|
| `POST /api/auth/mfa/enroll` · `POST /api/auth/mfa/verify` · `POST /api/auth/mfa/challenge` | TOTP enrolment & login challenge | Authenticated (pre-MFA session) | `MFA_*` |
| `POST /api/auth/mfa/skip` | **Local/demo only** — complete MFA without TOTP (404 in production) | Authenticated (pre-MFA session) | — |
| `POST /api/auth/step-up` | Re-authenticate for sensitive admin actions | Workforce | `STEP_UP_SUCCESS` |
| `POST /api/patients` | Register patient | Front desk | `PATIENT_CREATED` |
| `POST /api/patients/search` | Search (body: name/DOB/MRN) → minimal results | Front desk; clinician (own patients); PO | `PATIENT_SEARCHED` (query HMAC, result count) + `PHI_LISTED` per returned patient |
| `GET /api/patients/[id]` | Demographics view per role | `patient:read:demographics` | `PHI_VIEWED` |
| `PATCH /api/patients/[id]` | Update demographics (`version` required) | Front desk; patient (contact only) | `PATIENT_UPDATED` |
| `POST /api/patients/[id]/reveal-insurance` | Reveal member ID with reason | Front desk | `INSURANCE_REVEALED` |
| `GET /api/patients/[id]/chart` | Clinician chart (demographics + appointments + intakes + documents + notes) | Clinician team / emergency | `PHI_VIEWED` (sections) |
| `GET /api/me/patient` | Patient's own profile | Patient | `PHI_VIEWED` (self) |
| `GET /api/appointments` | Scoped list — front desk sees patient name, MRN, time, clinician, status; clinician own schedule; patient own | Patient (own), front desk (all), clinician (own) | `PHI_LISTED` (one per patient in the page, sections `["appointments"]`) |
| `POST /api/appointments` | Create / request | Front desk; patient (request) | `APPOINTMENT_CREATED` |
| `PATCH /api/appointments/[id]` | Reschedule (`version`) | Front desk | `APPOINTMENT_UPDATED` |
| `POST /api/appointments/[id]/transitions` | CHECK_IN, COMPLETE, CANCEL, NO_SHOW | Per state machine | `APPOINTMENT_STATUS_CHANGED` |
| `POST /api/intakes` | Create draft for an own appointment | Patient | `INTAKE_CREATED` |
| `PATCH /api/intakes/[id]` | Edit draft | Patient (DRAFT only) | `INTAKE_UPDATED` (field names) |
| `POST /api/intakes/[id]/submit` | Freeze version | Patient | `INTAKE_SUBMITTED` |
| `GET /api/intakes/[id]` | Read (clinical per role) | Patient own; clinician team/emergency | `PHI_VIEWED` |
| `POST /api/intakes/[id]/review` | Mark reviewed | Clinician team | `INTAKE_REVIEWED` |
| `POST /api/intakes/[id]/amend` | New version superseding old (reason) | Clinician team | `INTAKE_AMENDED` |
| `POST /api/patients/[id]/notes` · `POST /api/notes/[id]/amend` | Append-only notes | Clinician team | `NOTE_*` |
| `POST /api/patients/[id]/documents` | Upload with category | Patient (own), front desk (ID/insurance), clinician team | `DOCUMENT_UPLOADED` |
| `GET /api/patients/[id]/documents` | Metadata list per role | Per category rules | `PHI_VIEWED` (documents) |
| `GET /api/documents/[id]/view-url` · `GET /api/documents/[id]/download-url` | Signed URL ≤ 60 s (inline-sandboxed vs attachment) | Per category rules | `DOCUMENT_VIEWED` / `DOCUMENT_DOWNLOADED` |
| `POST /api/documents/[id]/share` · `/unshare` | Share with patient | Clinician team | `DOCUMENT_SHARED` / `UNSHARED` |
| `POST /api/intakes/[id]/ai-summary` | Request AI summary | Clinician team + vendor gate | `VENDOR_DISCLOSURE` / `_BLOCKED` |
| `POST /api/ai-summaries/[id]/decision` | Accept / reject | Clinician team | `AI_SUMMARY_*` |
| `POST /api/emergency-access` | Request (exact MRN + reason) | Clinician not on team | `EMERGENCY_ACCESS_STARTED` |
| `GET /api/privacy/emergency-access` · `POST /api/privacy/emergency-access/[id]/review` | Review queue | Privacy officer | `EMERGENCY_ACCESS_REVIEWED` |
| `GET /api/privacy/audit` | Audit explorer (filters, paginated) | Privacy officer | `ACCESS_REPORT_VIEWED` when filtered by patient |
| `GET /api/privacy/patients/[id]/access-report` | Access report for a patient | Privacy officer | `ACCESS_REPORT_VIEWED` |
| `GET /api/me/access-report` | Own access report (role, display name, action, date) | Patient | `ACCESS_REPORT_VIEWED` |
| `GET /api/privacy/audit/verify` | Chain verification status | Privacy officer | — |
| `GET /api/admin/care-team?patientId=` | Assignments for a patient (admin ref: name + MRN) | Admin | `PHI_LISTED` |
| `POST /api/admin/care-team` · `DELETE /api/admin/care-team/[id]` | Assign / remove (step-up) | Admin | `CARE_TEAM_*` |
| `POST /api/admin/patients/lookup` | Exact legal name + MRN → admin ref (id, name, MRN, legal-hold flag); body only, 404 on miss ([ADR-011](../adr/ADR-011-admin-patient-lookup.md)) | Admin | `PATIENT_SEARCHED` (query HMAC) + `PHI_LISTED` on hit |
| `POST /api/admin/patients/[id]/legal-hold` | Set/release hold (step-up, reason) | Admin, privacy officer | `LEGAL_HOLD_*` |
| `POST /api/admin/users/[id]/mfa-reset` | Reset MFA (step-up) | Admin | `MFA_RESET` |

Week 1 endpoints for users/admin remain. Week 1 `/api/cases/*` is retired in favour of `/api/intakes/*` ([ADR-006](../adr/ADR-006-healthcare-domain-model.md)).

## 2. State machines

**Appointment:** `REQUESTED → SCHEDULED → CHECKED_IN → COMPLETED`; `REQUESTED|SCHEDULED → CANCELLED`; `SCHEDULED → NO_SHOW`. Front desk does scheduling/check-in/cancel/no-show; clinician completes; patient requests and cancels own REQUESTED/SCHEDULED.

**Intake:** `DRAFT → SUBMITTED → REVIEWED`; `SUBMITTED|REVIEWED → (amend) new version SUBMITTED` with `supersedesId`. Content immutable after SUBMITTED (DB trigger blocks UPDATE of `clinicalEnc`, `contentHash`).

## 3. Data model (Prisma sketch)

```prisma
enum Role { PATIENT FRONT_DESK CLINICIAN ADMIN PRIVACY_OFFICER }
enum DocumentCategory { ID_CARD INSURANCE_CARD LAB_RESULT REFERRAL IMAGING_REPORT CONSENT OTHER_CLINICAL }

model User { id String @id @default(uuid()) email String @unique passwordHash String role Role
  isActive Boolean @default(true) displayName String mfaSecretEnc String? mfaEnabledAt DateTime?
  recoveryCodeHashes String[] createdAt DateTime @default(now()) lastLoginAt DateTime? }

model Patient { id String @id @default(uuid()) mrn String @unique userId String? @unique
  legalName String dateOfBirth DateTime phone String? email String? address Json?
  insuranceMemberIdEnc String? insuranceMemberIdLast4 String? emergencyContactEnc String?
  legalHold Boolean @default(false) legalHoldReason String? status String @default("ACTIVE")
  version Int @default(1) createdAt DateTime @default(now()) updatedAt DateTime @updatedAt }

model CareTeamMember { id String @id @default(uuid()) patientId String staffUserId String
  relation String active Boolean @default(true) startsAt DateTime @default(now()) endsAt DateTime?
  assignedById String createdAt DateTime @default(now())
  @@index([patientId, staffUserId]) }   // + partial unique index: one ACTIVE row per (patientId, staffUserId)

model Appointment { id String @id @default(uuid()) patientId String clinicianId String
  scheduledAt DateTime durationMin Int visitType String status String version Int @default(1)
  createdAt DateTime @default(now()) updatedAt DateTime @updatedAt }

model IntakeForm { id String @id @default(uuid()) patientId String appointmentId String
  versionNo Int status String clinicalEnc String contentHash String supersedesId String?
  submittedAt DateTime? reviewedById String? reviewedAt DateTime? amendReason String?
  createdAt DateTime @default(now()) }

model ClinicalNote { id String @id @default(uuid()) patientId String authorId String
  bodyEnc String amendsId String? createdAt DateTime @default(now()) }      // append-only

model ClinicalDocument { id String @id @default(uuid()) patientId String category DocumentCategory
  storageKey String @unique sha256 String sizeBytes Int mimeType String originalNameSanitised String
  scanStatus String uploadedById String sharedWithPatient Boolean @default(false)
  createdAt DateTime @default(now()) }

model AiSummary { id String @id @default(uuid()) intakeId String patientId String
  summaryEnc String vendor String status String requestedById String decidedById String?
  createdAt DateTime @default(now()) decidedAt DateTime? }

model EmergencyAccessGrant { id String @id @default(uuid()) userId String patientId String
  reason String expiresAt DateTime reviewStatus String @default("PENDING")
  reviewedById String? reviewNotes String? createdAt DateTime @default(now()) }

model VendorDisclosure { id String @id @default(uuid()) vendor String purpose String patientId String
  intakeId String? fieldsSent String[] payloadHash String baaReference String status String
  requestId String createdAt DateTime @default(now()) }                     // append-only

model AuditEvent { id String @id @default(uuid()) at DateTime @default(now()) actorId String?
  actorRole Role? action String resourceType String resourceId String? patientId String?
  outcome String emergency Boolean @default(false) reason String? sections String[] fieldNames String[]
  ip String? requestId String prevHash String hash String @unique
  @@index([patientId, at]) @@index([actorId, at]) }                        // append-only, hash-chained
```

## 4. Seed data (synthetic)

Patients `PT-A`, `PT-B`, `PT-C` (MRN `MRN-TEST-0000xx`, emails `@example.test`); front desk `FD-1`; clinicians `CL-1` (team of PT-A, PT-B), `CL-2` (team of PT-C); admin `AD-1`; privacy officer `PO-1`; appointments in every status; intakes in every status; documents in every category; canary values for leakage tests.
