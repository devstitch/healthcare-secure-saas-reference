# Week 2 UI demo script (≈6 minutes)

Live walkthrough against docker compose + seeded healthcare users. Shared password from
`SEED_PASSWORD` (printed by `npm run seed`).

| Role | Email | Home |
|------|--------|------|
| Patient PT-A | `pt-a@example.test` | `/portal` |
| Front desk FD-1 | `fd-1@example.test` | `/desk` |
| Clinician CL-1 | `cl-1@example.test` | `/care/patients` |
| Clinician CL-2 | `cl-2@example.test` | `/care/patients` |
| Privacy officer PO-1 | `po-1@example.test` | `/privacy` |
| Admin AD-1 | `ad-1@example.test` | `/admin/users` |

Seeded PT-A: name `PHI-CANARY-NAME`, MRN `MRN-TEST-000001`. Workforce accounts need MFA
(enrol once when prompted).

## 1. Patient — intake + portal (~90s)

1. Sign in as PT-A → **My care**.
2. Appointments → open a REQUESTED visit → **Intake**.
3. Complete steps (reason → … → review) → confirm → **Submit**. Point out: draft autosaves; after submit the form locks.
4. **Documents** / **Access report** — show shared results later in the flow; titles stay generic (`Documents · SecureFlow`).

## 2. Front desk — check-in (~45s)

1. Sign out → FD-1 → **Schedule**.
2. Pick the day with a **SCHEDULED** slot → **Check in**.
3. Point out: search is POST-only (no MRN in the URL); desk sees demographics, not clinical notes.

## 3. Clinician — chart, note, share, AI (~2 min)

1. CL-1 → search PT-A by MRN → open chart.
2. **Intake** → mark reviewed if SUBMITTED.
3. **Notes** → add a short note.
4. **Documents** → share a lab result with the patient (confirm dialog).
5. Optional: **Summarise with AI** → disclosure notice → accept draft. Point out: AI is labelled; BAA-gated.
6. Point out: emergency banner only after break-glass; idle timeout still applies.

## 4. Patient again — shared doc + access report (~30s)

1. PT-A → **Documents** — shared lab appears.
2. **Access report** — role + friendly action + date (no clinical body).

## 5. Isolation + emergency (~60s)

1. CL-2 opens PT-A chart URL → **Not Found** (no chart markup).
2. CL-2 → **Emergency access** → exact MRN + ≥20-char reason → lands on chart with banner/countdown.
3. PO-1 → **Emergency review** → Appropriate / notes → queue clears.

## 6. Admin — care team revoke (~45s)

1. AD-1 → **Care team** → look up PT-A (name + MRN) → remove CL-1 (step-up: password + TOTP).
2. Point out: admin ref is name + MRN only — no DOB/clinical.
3. CL-1 reopens PT-A → **Not Found** again.

## What to emphasise

| Theme | Where |
|-------|--------|
| Minimum necessary | Role DTOs / nav labels |
| No PHI in URLs/titles | Tab title + address bar throughout |
| Break-glass is loud | Banner + privacy review queue |
| Care team is the gate | CL-2 denied until emergency; CL-1 denied after remove |
| Audit / access report | Patient view + privacy explorer |
