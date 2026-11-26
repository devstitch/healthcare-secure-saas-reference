-- FH-14: the healthcare retention job could not delete an eligible patient.
--  1. Amendment chains (ClinicalNote.amendsId, IntakeForm.supersedesId) used ON DELETE RESTRICT,
--     which PostgreSQL checks per row immediately, so deleting a patient's whole chain in one
--     statement failed. NO ACTION is checked at the end of the statement: deleting the whole set
--     works, deleting a referenced row on its own is still refused.
--  2. VendorDisclosure.intakeId was RESTRICT. Disclosures are kept 6 years and "never deleted with
--     the record" (docs/healthcare/09), exactly like the patientId FK changed in J29: SET NULL.

ALTER TABLE "public"."ClinicalNote" DROP CONSTRAINT IF EXISTS "ClinicalNote_amendsId_fkey";
ALTER TABLE "public"."ClinicalNote"
  ADD CONSTRAINT "ClinicalNote_amendsId_fkey" FOREIGN KEY ("amendsId")
  REFERENCES "public"."ClinicalNote"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

ALTER TABLE "public"."IntakeForm" DROP CONSTRAINT IF EXISTS "IntakeForm_supersedesId_fkey";
ALTER TABLE "public"."IntakeForm"
  ADD CONSTRAINT "IntakeForm_supersedesId_fkey" FOREIGN KEY ("supersedesId")
  REFERENCES "public"."IntakeForm"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

ALTER TABLE "public"."VendorDisclosure" DROP CONSTRAINT IF EXISTS "VendorDisclosure_intakeId_fkey";
ALTER TABLE "public"."VendorDisclosure"
  ADD CONSTRAINT "VendorDisclosure_intakeId_fkey" FOREIGN KEY ("intakeId")
  REFERENCES "public"."IntakeForm"("id") ON DELETE SET NULL ON UPDATE CASCADE;
