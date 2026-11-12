# Security Policy

SecureFlow is a **learning reference implementation** maintained by DevStitch. It is not a production system and holds only synthetic data.

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Use GitHub's **private vulnerability reporting** (Security tab → "Report a vulnerability") and include:

- what you found and where (file, endpoint, commit)
- steps to reproduce
- the impact you expect (e.g. cross-user data access, privilege escalation, data leakage)

We aim to acknowledge reports within 5 working days.

## Scope

In scope: code in this repository, its CI workflows and its documented configuration.

Out of scope: denial-of-service against any hosted demo, social engineering, and findings that need a compromised developer machine.

## Our own rules

- No real personal data, client names or production credentials are ever committed.
- Secret scanning with push protection is enabled on this repository.
- Every fixed vulnerability gets a regression test in `tests/security/`.
