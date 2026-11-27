# H02 — PHI Inventory & Classification

Week 1 classes still apply. The healthcare module adds a sub-classification for health data and a **minimum-necessary view per role**. No field may be added without a row here ([checklists/phi-field.md](../checklists/phi-field.md)).

## 1. Classes

| Class | Definition | Handling |
|---|---|---|
| **PHI-Identifier** | Directly identifies the patient (name, DOB, contact, MRN, insurance ID, address) | Role views only; never in logs, URLs, emails, analytics, vendor payloads |
| **PHI-Clinical** | Health condition, care, symptoms, medications, results, notes | Field-level encryption; care team only; audited on every view |
| **PHI-Document** | Uploaded files about the patient | Private bucket; category-restricted; audited view/download/share |
| **PHI-Operational** | Appointment times, visit type, status linked to a patient | Front desk + care team; audited on change |
| **PHI-Audit** | Audit events that reference a patient | Privacy officer; append-only, hash-chained |
| Internal / Secret | As Week 1 | As Week 1 |

Even a masked value (`•••• 4417`), the fact of an appointment, or an email address tied to a clinic can be PHI. Treat it as PHI unless compliance says otherwise.

## 2. Field register (healthcare)

| Entity.field | Class | Stored as | Logged? |
|---|---|---|---|
| `patient.mrn` | PHI-Identifier | Plain, generated `MRN-TEST-######` in non-prod | ID only (internal UUID preferred) |
| `patient.legalName` | PHI-Identifier | Plain | Never |
| `patient.dateOfBirth` | PHI-Identifier | Date | Never |
| `patient.phone`, `patient.email`, `patient.address` | PHI-Identifier | Plain | Never |
| `patient.insuranceMemberIdEnc` / `insuranceMemberIdLast4` | PHI-Identifier (high) | AES-256-GCM + last-4 | Never |
| `patient.emergencyContact` | PHI-Identifier (third party) | Encrypted JSON | Never |
| `appointment.scheduledAt`, `visitType`, `status` | PHI-Operational | Plain | IDs + status only |
| `intakeForm.clinicalEnc` (reason, symptoms, medications, allergies, history) | PHI-Clinical | AES-256-GCM JSON, AAD = intakeId | Never |
| `intakeForm.contentHash` | Internal | SHA-256 of canonical clinical JSON | Allowed |
| `clinicalNote.bodyEnc` | PHI-Clinical | AES-256-GCM | Never |
| `aiSummary.summaryEnc` | PHI-Clinical (machine-generated) | AES-256-GCM | Never |
| `clinicalDocument.*` object | PHI-Document | Private bucket, SSE, random key | Doc ID only |
| `clinicalDocument.category` | PHI-Operational | Enum | Allowed |
| `clinicalDocument.originalNameSanitised` | PHI-Identifier (may contain names) | Sanitised string | Never |
| `auditEvent.*` | PHI-Audit | Append-only, hash-chained | N/A |
| `vendorDisclosure.*` | PHI-Audit | Append-only | N/A |
| `emergencyAccessGrant.reason` | PHI-Audit | Plain | Never |

## 3. Minimum necessary — what each role sees

| Data | Patient (self) | Front desk | Clinician (care team) | Clinician (not on team) | Admin | Privacy officer |
|---|---|---|---|---|---|---|
| Name, MRN | ✔ | ✔ | ✔ | Emergency access only | ✔ (to assign) | ✔ (in audit) |
| Legal-hold flag (boolean, [ADR-011](../adr/ADR-011-admin-patient-lookup.md)) | ✘ | ✘ | ✘ | ✘ | ✔ (to set/release) | ✔ |
| DOB | ✔ | ✔ | ✔ | Emergency only | ✘ | ✘ |
| Contact, address | ✔ | ✔ | ✔ | Emergency only | ✘ | ✘ |
| Insurance member ID | Last-4 | Last-4 (+ reveal w/ reason) | Last-4 | ✘ | ✘ | ✘ |
| Emergency contact | ✔ | ✔ | ✔ | Emergency only | ✘ | ✘ |
| Appointments | Own | All (scheduling) | Own patients + own schedule | ✘ | ✘ | ✘ |
| Intake clinical content | Own (submit, view) | **Status only** | ✔ (review) | Emergency only | ✘ | ✘ |
| Documents: ID / insurance card | Own | ✔ | ✔ | Emergency only | ✘ | ✘ |
| Documents: clinical (lab, referral, imaging, consent) | Own uploads + shared with patient | ✘ | ✔ | Emergency only | ✘ | ✘ |
| Clinical notes | ✘ (Week 2) | ✘ | ✔ | Emergency only | ✘ | ✘ |
| AI summary | ✘ | ✘ | ✔ (request, review) | ✘ | ✘ | ✘ |
| Audit: PHI access events | Own access report (who/when, no content) | ✘ | ✘ | ✘ | ✘ (security events only) | ✔ |

The client's privacy officer must approve this table (decision log [D-xx](01-compliance-boundary-and-discovery.md)). HHS guidance lets a covered entity give treating providers access to the whole record for treatment through role-based policies; the table above reflects that for the care team.

## 4. Where PHI must never appear

URLs and query strings · page titles · browser storage · client bundles · application logs · error trackers · analytics · email/SMS bodies (default) · CI logs · screenshots in the repo · Git history · support tickets · AI prompts **except** the approved, minimised vendor payload.
