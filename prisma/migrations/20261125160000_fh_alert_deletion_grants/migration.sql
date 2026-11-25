-- FH / W2-10: AlertEvent and DeletionRecord (added in J21) were never granted to the
-- least-privilege app role, so jobs and services running as sf_app could not record an alert or a
-- deletion. Both are append-only records: INSERT + SELECT only, never UPDATE/DELETE/TRUNCATE.
GRANT SELECT, INSERT ON TABLE "public"."AlertEvent", "public"."DeletionRecord" TO sf_app;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "public"."AlertEvent", "public"."DeletionRecord" FROM sf_app;
