# Checklist — Adding a New Data Field

Before a new field enters the schema:

- [ ] **Need:** why do we need it? Could a less precise version work (year vs full date, last-4 vs full number)?
- [ ] **Class:** Public / Internal / PII / Sensitive / Secret — added to the field register in [01](../01-data-classification.md) (product owner)
- [ ] **Storage:** plain, hashed, encrypted, or object storage? (architecture review)
- [ ] **Visibility:** which role views include it, masked or full? Updated in [06 §7](../06-access-control.md) (architecture review)
- [ ] **Validation:** schema rule with length/format limits in `src/shared/schemas`
- [ ] **Logging:** confirmed not logged; added to redact paths if it could appear in an object
- [ ] **Audit:** does changing or reading it need an audit event?
- [ ] **Retention:** how long, and how is it deleted?
- [ ] **Vendors:** does it leave our system (email, AI, analytics)? If yes, update [02](../02-responsibility-matrix.md)
- [ ] **Tests:** masking per role and log-leakage canary updated
