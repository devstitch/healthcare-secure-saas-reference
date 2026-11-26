# ADR-006: Healthcare domain model — the patient is the protected resource

- Status: Accepted
- Supersedes: [ADR-005](ADR-005-case-rls-opt-in.md) (row-level security for cases — the `Case` model is retired)
- Date: Week 2, Monday

## Context

Week 1 protected a `Case` owned by a customer and assigned to a team member. In healthcare, access is about **the patient**: many records (appointments, intakes, documents, notes) belong to one patient, and staff access depends on their relationship to that patient, not to a single record.

## Decision

- Introduce `Patient` as the root resource; `Appointment`, `IntakeForm`, `ClinicalDocument`, `ClinicalNote`, `AiSummary` all carry `patientId`.
- Week 1 `Case` becomes `IntakeForm` (linked to an appointment); `/api/cases/*` is retired.
- Roles: `CUSTOMER → PATIENT`, `TEAM → CLINICIAN`; add `FRONT_DESK` and `PRIVACY_OFFICER`; `ADMIN` loses all clinical access.
- Authorization questions become "what is this user's relationship to this patient?" (self, care team, emergency, none) plus the data category.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Keep `Case` and add fields | Less change | Access per case does not match care relationships; duplicated patient data per case |
| Separate healthcare app | Clean | Loses the Week 1 baseline we want to build on |

## Security consequences

- Case-level RLS (ADR-005) no longer applies. Patient isolation is enforced by the policy module, scoped queries and DTO key-set tests; database RLS for patients is re-evaluated with multi-tenancy in Week 3.

- One place (`patientId` + relationship) to enforce isolation; easier cross-patient tests (HC-01..HC-04).
- Migration must map existing roles and data without widening access; Week 1 tests are updated, not deleted.
