-- FH-14 / spec-check S-17: audit events and vendor disclosures must outlive the patient record
-- (docs/healthcare/06 §5, 09: "never deleted with the record") AND keep the patient/intake ID,
-- so access reports and the disclosure accounting still name the subject after retention.
-- ON DELETE SET NULL (J29 / 20261125170000) erased that ID. These columns become plain UUIDs.
ALTER TABLE "public"."AuditEvent" DROP CONSTRAINT IF EXISTS "AuditEvent_patientId_fkey";
ALTER TABLE "public"."VendorDisclosure" DROP CONSTRAINT IF EXISTS "VendorDisclosure_patientId_fkey";
ALTER TABLE "public"."VendorDisclosure" DROP CONSTRAINT IF EXISTS "VendorDisclosure_intakeId_fkey";
