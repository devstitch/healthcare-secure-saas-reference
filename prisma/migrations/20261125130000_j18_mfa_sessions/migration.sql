-- J18: workforce MFA + step-up session fields and audit actions.

ALTER TABLE "public"."Session"
  ADD COLUMN "mfaCompletedAt" TIMESTAMP(3),
  ADD COLUMN "stepUpAt" TIMESTAMP(3);

ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'MFA_ENROLLED';
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'MFA_CHALLENGE_FAILED';
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'MFA_RESET';
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'STEP_UP_SUCCESS';
ALTER TYPE "public"."AuditAction" ADD VALUE IF NOT EXISTS 'AUTH_SESSION_EXPIRED';
