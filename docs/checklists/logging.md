# Checklist — Safe Logging & Audit

## Application logs
- [ ] Structured JSON with requestId
- [ ] Allowlist only: method, route template, status, latency, userId, role, error code
- [ ] No request/response bodies
- [ ] No passwords, tokens, cookies, `Authorization` headers, signed URLs
- [ ] No PII (name, email, phone, address, DOB) or sensitive values (national ID, document content)
- [ ] Redact paths configured as a safety net
- [ ] Stack traces only in server logs, never in responses
- [ ] ORM/DB errors wrapped so query parameters are not logged
- [ ] `debug` level disabled in production

## Audit log
- [ ] Action from the closed enum
- [ ] Actor, role, resource, outcome, reason, IP, requestId, timestamp
- [ ] Records *that* sensitive data was accessed, never the value
- [ ] Written in the same transaction as the change
- [ ] Sensitive reads fail closed if the audit write fails
- [ ] Append-only at DB privilege level; no edit/delete API
- [ ] Denials audited

## Verification
- [ ] Canary log test (AC-13) passes
