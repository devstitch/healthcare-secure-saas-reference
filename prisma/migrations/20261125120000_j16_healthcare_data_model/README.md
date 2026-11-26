# J16 — healthcare data model

Week 1 `CUSTOMER` users become `PATIENT`. Week 1 `TEAM` users become `CLINICIAN`. `ADMIN` stays `ADMIN`.

`BreakGlassGrant` is dropped. Clinician emergency access (a different table) replaces admin break-glass. Nothing copies a Week 1 `Case` into a `Patient` or an `IntakeForm`. Case rows, notes, status history, and case documents stay where they are so the Week 1 case tests still have a schema. They are not the healthcare dataset.

Local demo data is not migrated. The development seed still refuses to wipe a database that already has users. To load the healthcare personas (`PT-A`, `PT-B`, `PT-C`, `FD-1`, `CL-1`, `CL-2`, `AD-1`, `PO-1`), drop the local volume, migrate, and seed an empty `*_dev` database.

`sf_app` may only `SELECT` and `INSERT` on `AuditEvent`, `VendorDisclosure`, and `ClinicalNote`. A trigger rejects changes to `IntakeForm.clinicalEnc` and `contentHash` once the intake is no longer `DRAFT`.
