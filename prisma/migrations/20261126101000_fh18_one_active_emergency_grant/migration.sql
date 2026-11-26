-- FH-18 / spec-check S-15: one active emergency grant per user + patient (docs/healthcare/04 r5),
-- enforced by the database. "Active" is time-based, so a partial unique index cannot express it;
-- an exclusion constraint forbids two grants for the same pair whose [createdAt, expiresAt)
-- windows overlap. GREATEST keeps the range valid for grants closed early (expiresAt < createdAt
-- becomes an empty range, which overlaps nothing). btree_gist is a trusted extension.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "public"."EmergencyAccessGrant"
  ADD CONSTRAINT "EmergencyAccessGrant_one_active_per_user_patient"
  EXCLUDE USING gist (
    "userId" WITH =,
    "patientId" WITH =,
    tsrange("createdAt", GREATEST("createdAt", "expiresAt"), '[)') WITH &&
  );
