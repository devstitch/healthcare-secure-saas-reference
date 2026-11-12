# Checklist — Making the Repository Public

**Sign-off required:** Principal Engineer (technical) and Product Lead (business). QA Lead confirms no open Critical/High findings.

## Content
- [ ] Only synthetic data anywhere: code, fixtures, seed, screenshots, docs, test logs
- [ ] No real client names, domains, people, phone numbers or emails
- [ ] No internal URLs, IP addresses, cloud account IDs or personal emails (check commit author emails too)
- [ ] Client-specific notes, contracts and real checklists live in a separate private repo

## Secrets
- [ ] Full history scanned with gitleaks — zero findings
- [ ] `.env` never committed; only `.env.example` with placeholders
- [ ] Any secret ever committed has been rotated (see [secret-rotation.md](secret-rotation.md))

## Repository settings
- [ ] Secret scanning + push protection enabled
- [ ] Dependabot alerts and security updates enabled
- [ ] Private vulnerability reporting enabled
- [ ] Branch protection on `main` with required checks
- [ ] Actions: read-only default token; actions pinned to SHAs

## Files
- [ ] README states: learning reference, not certified / production-ready
- [ ] `SECURITY.md`, `LICENSE` present
- [ ] Docs index up to date

## Sign-off

| Name | Date | Signature |
|---|---|---|
| Principal Engineer | | |
| Product Lead | | |
| QA Lead (no open Critical/High) | | |
