-- Least-privilege grants for sf_app (docs/06 §8).
-- Roles themselves are created by docker/postgres/init; this migration assumes they exist.

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE
    "User",
    "Session",
    "Case",
    "CaseNote",
    "Document",
    "BreakGlassGrant"
  TO sf_app;

GRANT SELECT, INSERT ON TABLE "AuditEvent", "StatusChange" TO sf_app;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "AuditEvent", "StatusChange" FROM sf_app;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO sf_app;
