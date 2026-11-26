-- FH-14 (root cause): J29 changed VendorDisclosure_patientId_fkey to ON DELETE SET NULL so the
-- disclosure accounting survives patient deletion (docs/healthcare/09: "never deleted with the
-- record"), but the column itself stayed NOT NULL — every retention delete of a patient with a
-- disclosure failed with a null-constraint violation. The Prisma schema already says String?.
ALTER TABLE "public"."VendorDisclosure" ALTER COLUMN "patientId" DROP NOT NULL;
