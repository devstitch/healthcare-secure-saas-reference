# Checklist — Adding a PHI Field

Use with [new-data-field.md](new-data-field.md) whenever the field is about a patient.

- [ ] **Purpose:** which workflow needs it? Could we not collect it, or collect less (age band vs DOB, last-4 vs full)?
- [ ] **Class:** PHI-Identifier / PHI-Clinical / PHI-Document / PHI-Operational — added to [H02](../healthcare/02-phi-inventory-classification.md)
- [ ] **Minimum-necessary row:** visibility decided for Patient, Front desk, Clinician (team / emergency), Admin, Privacy officer
- [ ] **Storage:** plain or field-encrypted (all clinical text and high-risk identifiers are encrypted)
- [ ] **Audit:** view/change of this field produces the right audit action (names only, never values)
- [ ] **Logs:** added to redact paths; canary test covers it
- [ ] **Leaves the system?** If it could reach a vendor, update the vendor gateway allowlist/denylist and [H07](../healthcare/07-vendor-boundaries-baa.md)
- [ ] **URLs/titles/emails:** confirmed it never appears there
- [ ] **Retention:** covered by the retention policy
- [ ] **Tests:** role-view tests and HC tests updated
