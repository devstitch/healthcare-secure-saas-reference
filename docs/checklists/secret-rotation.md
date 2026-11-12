# Runbook — Secret Exposure & Rotation

Use when a secret is committed, logged, pasted in chat/tickets, or suspected compromised. **Treat any exposed secret as compromised — deleting the commit is not enough.**

## Immediately (within 1 hour)

1. **Revoke / rotate** the secret at its source (Supabase secret/service-role key, database password, Supabase access token, API token).
2. **Deploy** the new value via the secret store / environment; restart services.
3. **Invalidate dependents** — e.g. rotating the Supabase JWT signing key invalidates all sessions; revoking a leaked secret key breaks every server using it until redeployed.
4. **Record** what, when, where it was exposed, and who was notified.

## Then

5. **Check for misuse** — access logs for the credential during the exposure window.
6. **Remove from history** if committed (history rewrite + force-push with team agreement), and confirm GitHub secret scanning alerts are closed.
7. **Find the cause** — why did the control (push protection, gitleaks, review) not stop it?
8. **Add prevention** — new gitleaks rule, checklist item, or test.

## Field encryption key (special case)

1. Generate new key, set `FIELD_ENCRYPTION_KEY_VERSION=v2`.
2. Deploy with both keys available for decryption; new writes use v2.
3. Run re-encryption job: decrypt with v1, encrypt with v2.
4. Remove v1 once all rows report `v2:` prefix.

## Who to notify

| Situation | Notify |
|---|---|
| Any exposure | Principal Engineer (technical owner), Backend Engineer |
| Production / client data possibly affected | Product Lead → client per [02 responsibility matrix](../02-responsibility-matrix.md) |
