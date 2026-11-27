-- Allow NEEDS_FOLLOW_UP per EmergencyReview contract (docs/healthcare/13, H29 checklist).
ALTER TABLE "EmergencyAccessGrant" DROP CONSTRAINT IF EXISTS "EmergencyAccessGrant_reviewStatus_check";
ALTER TABLE "EmergencyAccessGrant" ADD CONSTRAINT "EmergencyAccessGrant_reviewStatus_check" CHECK (
  "reviewStatus" IN ('PENDING', 'APPROPRIATE', 'INAPPROPRIATE', 'NEEDS_FOLLOW_UP')
);
