# ADR-004: Application-level encryption for national ID

- Status: Accepted
- Date: Week 1, Wednesday
- Deciders: Principal Engineer, Backend Engineer, Product Lead

## Context

National ID / account numbers are classified **Sensitive**. Disk-level encryption alone does not protect against a leaked DB backup, an over-broad query, or someone with read access to the DB.

## Decision

- Encrypt `nationalId` in the application with AES-256-GCM before it reaches the DB.
- 32-byte key from `FIELD_ENCRYPTION_KEY`, stored outside the DB and different per environment.
- Random 12-byte IV per value; AAD = case ID; stored as `v1:<iv>:<ciphertext>:<tag>` for key-version rotation.
- Store `nationalIdLast4` separately so masked views never decrypt.
- Only the reveal service decrypts, and only after authorization and a successful audit write.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Postgres `pgcrypto` | In-DB functions | Key passes through SQL; can appear in DB logs |
| Cloud KMS envelope encryption | Best practice for production | Needs cloud setup; planned for Week 3 |
| No field encryption | Simpler | DB read access = all IDs exposed |

## Security consequences

- DB dump alone does not expose national IDs.
- Key management becomes critical → rotation checklist; Week 3 moves the key to KMS.
- Test: AC-22 (reveal audited), plus a unit test that ciphertext from case A fails to decrypt under case B's AAD.
