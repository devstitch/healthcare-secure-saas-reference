# Frontend demo script (≈5 minutes) — Week 1 (retired)

> **Retired:** the Week 1 case workflow UI was removed. Use
> [week-2-ui-demo-script.md](./week-2-ui-demo-script.md) for the healthcare demo.

Live walkthrough against docker compose / seeded users. Shared password from seed
(printed once by `npm run db:seed`; set `SEED_PASSWORD` in the environment before seeding).

| Role | Email |
|------|--------|
| Customer A | `customer.a@example.test` |
| Team T1 | `team.t1@example.test` |
| Admin | `admin.x@example.test` |

## 1. Customer — create, upload, submit (~90s)

1. Open `/login` as Customer A → land on **My cases**.
2. **Start a new case** — fill name, DOB, phone, address, national ID, reason → **Create case**.
3. Point out: page title stays generic (`Case` / product name), no PII in the tab title.
4. Upload a PDF → document appears with scan status.
5. **Submit** → confirm → status **SUBMITTED**.
6. Point out: actions come only from `allowedActions` (edit/upload disappear after submit).

## 2. Admin — assign (~45s)

1. Sign out → Admin → `/admin/cases`.
2. Find the new case → **Assign** → pick `team.t1@example.test`.
3. Point out: assignee list is active TEAM users only; customer never appears.

## 3. Team — review, request info, reveal, approve (~2 min)

1. Sign in as T1 → `/review` → open the case.
2. **Start review** → **IN_REVIEW**.
3. Show masked **National ID** / phone / address (bullets or city-only).
4. **Request info** with a short message → **INFO_REQUESTED**.
5. Switch to Customer A → open case → read team message → **Respond** with ≥10 chars → back to **IN_REVIEW**.
6. As T1 again → **Reveal** on National ID with a reason → value shows briefly, audited.
7. **Approve** with a reason → **APPROVED**.
8. Point out: reveal requires reason; value is not left on screen forever.

## 4. Admin — close + audit (~60s)

1. Admin → **Close** on the approved case → **CLOSED**.
2. Optional: **Break-glass** with a long reason → red banner + countdown (do not leave it running into Q&A).
3. `/admin/audit` — filter or scroll to show `CASE_*`, `DOCUMENT_*`, `FIELD_REVEALED`, `AUTH_*`.
4. Point out: audit is append-only; UI never invents permissions the API did not allow.

## 5. Negative beats (optional 30s)

- Customer A opens Customer B’s case URL → same NotFound as missing.
- Customer visits `/admin` → redirected to `/cases`.
- Admin download without break-glass → no download control / API 403.

## What to emphasise

| Theme | Where |
|-------|--------|
| Masking | Team case summary before reveal |
| Reveal | Reason + short visibility + audit |
| `allowedActions` | Buttons appear/disappear with status |
| Break-glass | Admin-only, timed, banner |
| Audit | End-to-end trail of the walkthrough |
