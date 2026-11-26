# ADR-007: Care-team ABAC, minimum-necessary views and clinician emergency access

- Status: Accepted
- Date: Week 2, Monday

## Context

Clinicians should see only patients they care for (minimum necessary, least privilege), but the Security Rule requires an emergency access procedure. Week 1 used an admin break-glass, which would let administrators read clinical data.

## Decision

- Clinical access requires an **active care-team membership** assigned by an admin (step-up required).
- Each role has a dedicated minimum-necessary DTO ([H02 §3](../healthcare/02-phi-inventory-classification.md)); front desk sees demographics, scheduling and ID/insurance documents only.
- **Emergency access is for clinicians only**: exact MRN, reason, 30 minutes, every access flagged, privacy-officer review. Admin break-glass is removed.
- Admin and privacy officer never receive clinical content.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| All clinicians see all patients | Simple, common in small clinics | Violates our minimum-necessary design; larger blast radius |
| Department-based access | Scales | No departments in the scenario; can be added later as another attribute |
| Keep admin break-glass | Familiar from Week 1 | Admins do not treat patients; unnecessary PHI exposure |

## Security consequences

- Strong isolation (HC-01, HC-02), but care-team assignment becomes a critical admin function → step-up + audit.
- Emergency access can be abused → review queue + alerts (HC-08, HC-09).
- The client's privacy officer must approve the role table (decision log).
