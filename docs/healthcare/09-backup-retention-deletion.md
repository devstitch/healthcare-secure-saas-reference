# H09 — Backups, Recovery, Retention & Deletion

## 1. Backups and recovery (contingency planning support)

| Item | Target (confirm with client — D-xx) |
|---|---|
| Database | Daily snapshot + point-in-time recovery (e.g. 35 days); encrypted; cross-region copy if required |
| Object storage | Versioning on; replication if required; SSE-KMS |
| Restore test | Quarterly restore into an **isolated** environment; verify row counts, document hashes, audit chain; record result |
| RPO / RTO | Placeholder: RPO 24 h, RTO 8 h — client decides |
| Access | Backup/restore role separate from runtime; two-person approval for production restore |
| Keys | Backup encryption keys stored separately from backups |

Runbook: `docs/runbooks/restore.md` (created in implementation) — steps, verification queries, who to notify.

## 2. Retention

Retention periods for medical records are set by state law, payer contracts and client policy — **not** by engineering. The system supports whatever the client decides:

| Record type | Default placeholder | Configurable? | Notes |
|---|---|---|---|
| Patient profile + clinical records | Client policy (e.g. years after last visit) | Yes | Minors and special categories may differ |
| Intake versions, notes, AI summaries | Same as clinical record | Yes | Kept together with the record |
| Documents | Same as clinical record | Yes | Deleted from storage and DB together |
| Audit events, disclosures | 6 years (placeholder) | Yes | Never deleted with the record |
| Sessions | Expiry + 7 days | Yes | Operational |
| Application logs | 30 days | Yes | No PHI by design |
| Backups | 35 days | Yes | Deleted data disappears from backups as they expire |

Policy file `config/retention-policy.json` (path in `RETENTION_POLICY_PATH`): record type → retention rule → action (delete / review).

## 3. Legal hold

`legalHold` flag on a patient (privacy officer or admin with step-up, reason required, audited). Records under hold are never deleted; the retention job skips them and reports them.

## 4. Deletion workflow

1. Retention job (dry-run by default) lists patients whose retention has expired and who are not on legal hold.
2. Privacy officer approves the batch (in-app or signed file).
3. Job deletes **objects first**, then DB rows (documents, intake versions, notes, AI summaries, appointments, care-team rows, patient), in batches, logging IDs only.
4. Writes `RECORD_RETENTION_DELETED` audit events (patient UUID, counts) and a deletion record (batch ID, approver, counts, timestamp).
5. Field-encryption keys are **not** per-patient in Week 2, so crypto-shredding is not used; deleted data ages out of backups within the backup window — documented in the deletion record.
6. Contract end: export (if the client requires return of data) → verified deletion → certificate of deletion produced for the client.

## 5. Tests the team demonstrates

- Dry-run deletes nothing; real run removes DB rows **and** objects for eligible patients only.
- Legal hold blocks deletion.
- Restore test procedure documented with evidence (synthetic data).
