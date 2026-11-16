-- Defence-in-depth RLS mirroring policy module (docs/06 §8).
-- When app.role is unset, allow all (app-layer policy remains the control).
-- When withUserContext() sets app.role / app.user_id, enforce visibility.
-- FORCE so the table owner (sf_migrator) cannot bypass RLS either.
ALTER TABLE "Case" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Case" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS case_visibility ON "Case";
CREATE POLICY case_visibility ON "Case" USING (
  coalesce(current_setting('app.role', true), '') = ''
  OR current_setting('app.role', true) = 'ADMIN'
  OR "ownerId"::text = current_setting('app.user_id', true)
  OR "assignedToId"::text = current_setting('app.user_id', true)
);
