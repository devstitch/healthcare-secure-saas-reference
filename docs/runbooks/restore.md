# Restore runbook (Week 2)

Restore from backup into an **isolated** environment. Never restore over production without a change ticket.

## Steps

1. Provision isolated Postgres + MinIO from the approved backup snapshot.
2. Point `DATABASE_MIGRATOR_URL` / `DATABASE_URL` / S3 env at the isolated stack.
3. Run `npx prisma migrate deploy`.
4. Run verification:

```bash
npx tsx --conditions=react-server scripts/restore-verify.ts
npm run audit:verify
```

5. Notify: privacy officer, security lead, on-call engineer.

## Verification queries (also in `scripts/restore-verify.ts`)

- Patient / appointment / intake / document / note counts
- Sample clinical document sha256 vs object bytes
- `audit:verify` chain status
