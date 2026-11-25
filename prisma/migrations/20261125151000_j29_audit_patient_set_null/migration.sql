-- Allow patient hard-delete while retaining audit/disclosure rows (J29).
ALTER TABLE "AuditEvent" DROP CONSTRAINT IF EXISTS "AuditEvent_patientId_fkey";
ALTER TABLE "AuditEvent"
  ADD CONSTRAINT "AuditEvent_patientId_fkey"
  FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "VendorDisclosure" DROP CONSTRAINT IF EXISTS "VendorDisclosure_patientId_fkey";
ALTER TABLE "VendorDisclosure"
  ADD CONSTRAINT "VendorDisclosure_patientId_fkey"
  FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE SET NULL ON UPDATE CASCADE;
