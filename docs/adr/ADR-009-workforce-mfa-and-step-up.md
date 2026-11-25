# ADR-009: MFA for the workforce, step-up for sensitive admin actions, shorter staff sessions

- Status: Accepted
- Date: Week 2, Monday

## Context

Person or entity authentication and automatic logoff are Security Rule specifications; compromised staff accounts are the most likely path to large PHI exposure. Week 1 had password-only sessions with a 30-minute idle timeout.

## Decision

- TOTP MFA (RFC 6238) **required** for FRONT_DESK, CLINICIAN, ADMIN, PRIVACY_OFFICER; optional for patients. Secrets encrypted with the field keyring; recovery codes stored as hashes.
- A session is "MFA-complete" only after the challenge; before that it can reach only `/api/auth/mfa/*`.
- Step-up (password + TOTP within 5 minutes) for role change, MFA reset, care-team assignment, deactivation, legal hold.
- Idle timeout: staff 15 minutes, patients 30; absolute 8 hours; privacy blur after 2 minutes idle on staff screens.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| WebAuthn / passkeys | Phishing-resistant | More UI and device work; planned as a later upgrade |
| SSO with the clinic's IdP | Central control | Not available in the scenario; design keeps it possible |
| SMS codes | Familiar | Weaker; sends data to an SMS vendor |

## Security consequences

- Account takeover risk reduced (HC-10, HC-11); MFA reset becomes a sensitive, audited admin action.
