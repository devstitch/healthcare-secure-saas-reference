-- J16 healthcare data model.
-- Case rows are NOT copied into patients. See README.md in this folder.

DROP TABLE "public"."BreakGlassGrant";

CREATE TYPE "public"."Role_new" AS ENUM ('PATIENT', 'FRONT_DESK', 'CLINICIAN', 'ADMIN', 'PRIVACY_OFFICER');

ALTER TABLE "public"."User" ALTER COLUMN "role" TYPE "public"."Role_new" USING (
  CASE "role"::text
    WHEN 'CUSTOMER' THEN 'PATIENT'
    WHEN 'TEAM' THEN 'CLINICIAN'
    ELSE "role"::text
  END
)::"public"."Role_new";

ALTER TABLE "public"."AuditEvent" ALTER COLUMN "actorRole" TYPE "public"."Role_new" USING (
  CASE "actorRole"::text
    WHEN 'CUSTOMER' THEN 'PATIENT'
    WHEN 'TEAM' THEN 'CLINICIAN'
    ELSE "actorRole"::text
  END
)::"public"."Role_new";

DROP TYPE "public"."Role";
ALTER TYPE "public"."Role_new" RENAME TO "Role";

CREATE TYPE "public"."DocumentCategory" AS ENUM (
  'ID_CARD',
  'INSURANCE_CARD',
  'LAB_RESULT',
  'REFERRAL',
  'IMAGING_REPORT',
  'CONSENT',
  'OTHER_CLINICAL'
);

ALTER TABLE "public"."User"
  ADD COLUMN "displayName" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "mfaSecretEnc" TEXT,
  ADD COLUMN "mfaEnabledAt" TIMESTAMP(3),
  ADD COLUMN "recoveryCodeHashes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "public"."AuditEvent"
  ADD COLUMN "patientId" TEXT,
  ADD COLUMN "emergency" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "sections" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "fieldNames" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "prevHash" TEXT,
  ADD COLUMN "hash" TEXT;

CREATE UNIQUE INDEX "AuditEvent_hash_key" ON "public"."AuditEvent"("hash");
CREATE INDEX "AuditEvent_patientId_at_idx" ON "public"."AuditEvent"("patientId", "at");
CREATE INDEX "AuditEvent_actorId_at_idx" ON "public"."AuditEvent"("actorId", "at");

CREATE TABLE "public"."Patient" (
  "id" TEXT NOT NULL,
  "mrn" TEXT NOT NULL,
  "userId" TEXT,
  "legalName" TEXT NOT NULL,
  "dateOfBirth" TIMESTAMP(3) NOT NULL,
  "phone" TEXT,
  "email" TEXT,
  "address" JSONB,
  "insuranceMemberIdEnc" TEXT,
  "insuranceMemberIdLast4" TEXT,
  "emergencyContactEnc" TEXT,
  "legalHold" BOOLEAN NOT NULL DEFAULT false,
  "legalHoldReason" TEXT,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Patient_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Patient_mrn_key" ON "public"."Patient"("mrn");
CREATE UNIQUE INDEX "Patient_userId_key" ON "public"."Patient"("userId");
CREATE INDEX "Patient_legalName_idx" ON "public"."Patient"("legalName");

ALTER TABLE "public"."Patient"
  ADD CONSTRAINT "Patient_status_check" CHECK ("status" IN ('ACTIVE', 'INACTIVE'));

CREATE TABLE "public"."CareTeamMember" (
  "id" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "staffUserId" TEXT NOT NULL,
  "relation" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endsAt" TIMESTAMP(3),
  "assignedById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CareTeamMember_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CareTeamMember_patientId_staffUserId_idx" ON "public"."CareTeamMember"("patientId", "staffUserId");
CREATE INDEX "CareTeamMember_staffUserId_idx" ON "public"."CareTeamMember"("staffUserId");
CREATE UNIQUE INDEX "CareTeamMember_one_active_pair_key"
  ON "public"."CareTeamMember"("patientId", "staffUserId")
  WHERE "active" = true;

CREATE TABLE "public"."Appointment" (
  "id" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "clinicianId" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "durationMin" INTEGER NOT NULL,
  "visitType" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Appointment_patientId_idx" ON "public"."Appointment"("patientId");
CREATE INDEX "Appointment_clinicianId_idx" ON "public"."Appointment"("clinicianId");

ALTER TABLE "public"."Appointment"
  ADD CONSTRAINT "Appointment_status_check" CHECK (
    "status" IN ('REQUESTED', 'SCHEDULED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW')
  );

CREATE TABLE "public"."IntakeForm" (
  "id" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "appointmentId" TEXT NOT NULL,
  "versionNo" INTEGER NOT NULL,
  "status" TEXT NOT NULL,
  "clinicalEnc" TEXT NOT NULL,
  "contentHash" TEXT NOT NULL,
  "supersedesId" TEXT,
  "submittedAt" TIMESTAMP(3),
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "amendReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IntakeForm_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "IntakeForm_patientId_idx" ON "public"."IntakeForm"("patientId");
CREATE INDEX "IntakeForm_appointmentId_idx" ON "public"."IntakeForm"("appointmentId");

ALTER TABLE "public"."IntakeForm"
  ADD CONSTRAINT "IntakeForm_status_check" CHECK ("status" IN ('DRAFT', 'SUBMITTED', 'REVIEWED'));

CREATE TABLE "public"."ClinicalNote" (
  "id" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "bodyEnc" TEXT NOT NULL,
  "amendsId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClinicalNote_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClinicalNote_patientId_idx" ON "public"."ClinicalNote"("patientId");

CREATE TABLE "public"."ClinicalDocument" (
  "id" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "category" "public"."DocumentCategory" NOT NULL,
  "storageKey" TEXT NOT NULL,
  "sha256" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "mimeType" TEXT NOT NULL,
  "originalNameSanitised" TEXT NOT NULL,
  "scanStatus" TEXT NOT NULL,
  "uploadedById" TEXT NOT NULL,
  "sharedWithPatient" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClinicalDocument_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClinicalDocument_storageKey_key" ON "public"."ClinicalDocument"("storageKey");
CREATE INDEX "ClinicalDocument_patientId_idx" ON "public"."ClinicalDocument"("patientId");
CREATE INDEX "ClinicalDocument_patientId_category_idx" ON "public"."ClinicalDocument"("patientId", "category");

ALTER TABLE "public"."ClinicalDocument"
  ADD CONSTRAINT "ClinicalDocument_scanStatus_check" CHECK ("scanStatus" IN ('PENDING', 'CLEAN', 'INFECTED'));

CREATE TABLE "public"."AiSummary" (
  "id" TEXT NOT NULL,
  "intakeId" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "summaryEnc" TEXT NOT NULL,
  "vendor" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "requestedById" TEXT NOT NULL,
  "decidedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "decidedAt" TIMESTAMP(3),
  CONSTRAINT "AiSummary_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiSummary_intakeId_idx" ON "public"."AiSummary"("intakeId");
CREATE INDEX "AiSummary_patientId_idx" ON "public"."AiSummary"("patientId");

ALTER TABLE "public"."AiSummary"
  ADD CONSTRAINT "AiSummary_status_check" CHECK ("status" IN ('DRAFT', 'ACCEPTED', 'REJECTED'));

CREATE TABLE "public"."EmergencyAccessGrant" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "reviewStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "reviewedById" TEXT,
  "reviewNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EmergencyAccessGrant_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EmergencyAccessGrant_userId_patientId_idx" ON "public"."EmergencyAccessGrant"("userId", "patientId");
CREATE INDEX "EmergencyAccessGrant_patientId_idx" ON "public"."EmergencyAccessGrant"("patientId");

ALTER TABLE "public"."EmergencyAccessGrant"
  ADD CONSTRAINT "EmergencyAccessGrant_reviewStatus_check" CHECK (
    "reviewStatus" IN ('PENDING', 'APPROPRIATE', 'INAPPROPRIATE')
  );

CREATE TABLE "public"."VendorDisclosure" (
  "id" TEXT NOT NULL,
  "vendor" TEXT NOT NULL,
  "purpose" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "intakeId" TEXT,
  "fieldsSent" TEXT[] NOT NULL,
  "payloadHash" TEXT NOT NULL,
  "baaReference" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VendorDisclosure_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "VendorDisclosure_patientId_idx" ON "public"."VendorDisclosure"("patientId");

ALTER TABLE "public"."VendorDisclosure"
  ADD CONSTRAINT "VendorDisclosure_status_check" CHECK ("status" IN ('RECORDED', 'BLOCKED'));

ALTER TABLE "public"."Patient"
  ADD CONSTRAINT "Patient_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."CareTeamMember"
  ADD CONSTRAINT "CareTeamMember_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "public"."Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."CareTeamMember"
  ADD CONSTRAINT "CareTeamMember_staffUserId_fkey" FOREIGN KEY ("staffUserId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."CareTeamMember"
  ADD CONSTRAINT "CareTeamMember_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."Appointment"
  ADD CONSTRAINT "Appointment_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "public"."Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."Appointment"
  ADD CONSTRAINT "Appointment_clinicianId_fkey" FOREIGN KEY ("clinicianId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."IntakeForm"
  ADD CONSTRAINT "IntakeForm_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "public"."Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."IntakeForm"
  ADD CONSTRAINT "IntakeForm_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "public"."Appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."IntakeForm"
  ADD CONSTRAINT "IntakeForm_supersedesId_fkey" FOREIGN KEY ("supersedesId") REFERENCES "public"."IntakeForm"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."IntakeForm"
  ADD CONSTRAINT "IntakeForm_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."ClinicalNote"
  ADD CONSTRAINT "ClinicalNote_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "public"."Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."ClinicalNote"
  ADD CONSTRAINT "ClinicalNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."ClinicalNote"
  ADD CONSTRAINT "ClinicalNote_amendsId_fkey" FOREIGN KEY ("amendsId") REFERENCES "public"."ClinicalNote"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."ClinicalDocument"
  ADD CONSTRAINT "ClinicalDocument_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "public"."Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."ClinicalDocument"
  ADD CONSTRAINT "ClinicalDocument_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."AiSummary"
  ADD CONSTRAINT "AiSummary_intakeId_fkey" FOREIGN KEY ("intakeId") REFERENCES "public"."IntakeForm"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."AiSummary"
  ADD CONSTRAINT "AiSummary_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "public"."Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."AiSummary"
  ADD CONSTRAINT "AiSummary_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."AiSummary"
  ADD CONSTRAINT "AiSummary_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."EmergencyAccessGrant"
  ADD CONSTRAINT "EmergencyAccessGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."EmergencyAccessGrant"
  ADD CONSTRAINT "EmergencyAccessGrant_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "public"."Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."EmergencyAccessGrant"
  ADD CONSTRAINT "EmergencyAccessGrant_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."VendorDisclosure"
  ADD CONSTRAINT "VendorDisclosure_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "public"."Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."VendorDisclosure"
  ADD CONSTRAINT "VendorDisclosure_intakeId_fkey" FOREIGN KEY ("intakeId") REFERENCES "public"."IntakeForm"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "public"."AuditEvent"
  ADD CONSTRAINT "AuditEvent_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "public"."Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION "public"."intake_form_clinical_immutable"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD."status" <> 'DRAFT' AND (
    NEW."clinicalEnc" IS DISTINCT FROM OLD."clinicalEnc"
    OR NEW."contentHash" IS DISTINCT FROM OLD."contentHash"
  ) THEN
    RAISE EXCEPTION 'clinical content is immutable once intake status is %', OLD."status"
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "intake_form_clinical_immutable"
  BEFORE UPDATE ON "public"."IntakeForm"
  FOR EACH ROW
  EXECUTE FUNCTION "public"."intake_form_clinical_immutable"();

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  "public"."Patient",
  "public"."CareTeamMember",
  "public"."Appointment",
  "public"."IntakeForm",
  "public"."ClinicalDocument",
  "public"."AiSummary",
  "public"."EmergencyAccessGrant"
TO sf_app;

GRANT SELECT, INSERT ON TABLE "public"."ClinicalNote", "public"."VendorDisclosure" TO sf_app;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "public"."ClinicalNote", "public"."VendorDisclosure" FROM sf_app;
