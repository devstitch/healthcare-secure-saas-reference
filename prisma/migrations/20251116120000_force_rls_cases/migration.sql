-- Ensure table owner cannot bypass Case RLS (idempotent if already forced).
ALTER TABLE "Case" FORCE ROW LEVEL SECURITY;
