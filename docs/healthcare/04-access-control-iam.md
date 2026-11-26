# H04 — Healthcare IAM & Access Control

Policy v2 extends Week 1's central `can()` with healthcare attributes. Everything in Week 1 [06-access-control.md](../06-access-control.md) still applies (404 vs 403, scoped queries, owner from session, deny by default).

## 1. Roles

| Role | Workforce? | Purpose | MFA |
|---|---|---|---|
| `PATIENT` | No | Own profile, appointments, intake, documents, access report | Optional (offered) |
| `FRONT_DESK` | Yes | Registration, demographics, scheduling, check-in, ID/insurance documents | **Required** |
| `CLINICIAN` | Yes | Care for **assigned** patients: chart, intake review, notes, documents, AI summary | **Required** |
| `ADMIN` | Yes | Users, roles, care-team assignment, system security events. **No clinical content** | **Required** + step-up |
| `PRIVACY_OFFICER` | Yes | PHI access audit, access reports, emergency-access review. **No clinical content** | **Required** |

Unique user identification: every person has their own account; no shared logins; service accounts are separate and non-interactive.

## 2. Attributes used by the policy

| Attribute | Source |
|---|---|
| `user.role`, `user.mfaVerifiedAt` | Session |
| `careTeam(user, patient)` | Active `CareTeamMember` row (`active = true`, within `startsAt..endsAt`) |
| `emergency(user, patient)` | Active `EmergencyAccessGrant` |
| `patient.userId == user.id` | Patient self |
| `document.category` | `ID_CARD`, `INSURANCE_CARD`, `LAB_RESULT`, `REFERRAL`, `IMAGING_REPORT`, `CONSENT`, `OTHER_CLINICAL` |
| `document.sharedWithPatient` | Boolean |
| `intake.status`, `appointment.status` | Record |

## 3. Action catalogue (additions)

```
patient:read:demographics   patient:update:demographics   patient:search   patient:create
patient:reveal:insurance    patient:read:clinical
appointment:list   appointment:create   appointment:update   appointment:checkin   appointment:cancel
intake:create   intake:update   intake:submit   intake:read   intake:review   intake:amend
note:create   note:read
document:upload   document:list   document:view   document:download   document:share
ai:summarise   ai:review
careteam:assign   careteam:remove
emergency:request   emergency:review
audit:read:phi   audit:read:security   accessreport:read:self   accessreport:read:any
user:manage   mfa:reset
```

## 4. Access matrix

| Action | Patient | Front desk | Clinician (team) | Clinician (other) | Admin | Privacy officer |
|---|---|---|---|---|---|---|
| Demographics read | Self | ✔ | ✔ | Emergency | Name+MRN | Name+MRN |
| Demographics update | Self (contact only) | ✔ | ✘ | ✘ | ✘ | ✘ |
| Patient search | ✘ | ✔ (minimal results) | Own patients | Exact MRN → emergency | Name+MRN | ✔ (audit lookup) |
| Insurance reveal | ✘ (last-4) | ✔ + reason | ✘ | ✘ | ✘ | ✘ |
| Appointments | Own: request, cancel | All: create, update, check-in, cancel | Own patients: read, complete | ✘ | ✘ | ✘ |
| Intake create/update/submit | Own (DRAFT) | ✘ | ✘ | ✘ | ✘ | ✘ |
| Intake read clinical | Own | ✘ (status only) | ✔ | Emergency | ✘ | ✘ |
| Intake review / amend | ✘ | ✘ | ✔ | ✘ | ✘ | ✘ |
| Notes create/read | ✘ | ✘ | ✔ | Emergency (read) | ✘ | ✘ |
| Document upload | Own | ID/insurance only | ✔ | ✘ | ✘ | ✘ |
| Document view/download | Own uploads + shared | ID/insurance only | ✔ | Emergency | ✘ | ✘ |
| Document share with patient | ✘ | ✘ | ✔ | ✘ | ✘ | ✘ |
| AI summarise / review | ✘ | ✘ | ✔ | ✘ | ✘ | ✘ |
| Care-team assign/remove | ✘ | ✘ | ✘ | ✘ | ✔ | ✘ |
| Emergency access request | ✘ | ✘ | — | ✔ | ✘ | ✘ |
| Emergency access review | ✘ | ✘ | ✘ | ✘ | ✘ | ✔ |
| Audit PHI events | Own access report | ✘ | ✘ | ✘ | ✘ | ✔ |
| Audit security events | ✘ | ✘ | ✘ | ✘ | ✔ | ✔ |
| Users / roles / MFA reset | ✘ | ✘ | ✘ | ✘ | ✔ (step-up; not self) | ✘ |

## 5. Rules

1. **Care team decides clinical access.** Clinicians see only patients with an active care-team row. Lists are scoped in the query (`WHERE EXISTS careTeam…`), never filtered after loading.
2. **404 for invisible patients**, including in search results and direct URLs — the same Not Found as a missing record.
3. **Category rules for documents** are part of `can()`, not UI logic.
4. **Admins administer, they do not treat.** Admin and privacy-officer DTOs never contain clinical content, DOB, contact or documents. Admin break-glass from Week 1 is **replaced** by clinician emergency access; admins cannot read clinical data at all.
5. **Emergency access** (164.312(a)(2)(ii)): clinician not on the team, exact MRN, reason ≥ 20 chars, 30 minutes, one active grant per user+patient, banner in UI, every access flagged, mandatory privacy-officer review within the agreed time. Repeated use triggers an alert.
6. **MFA** for every workforce role: TOTP (RFC 6238), secrets encrypted, recovery codes hashed. Sessions created without a completed MFA challenge can only reach `/api/auth/mfa/*`.
7. **Step-up re-authentication** (password + TOTP within the last 5 minutes) for: role change, MFA reset, care-team assignment, user deactivation.
8. **Automatic logoff**: workforce idle 15 minutes, absolute 8 hours; patients idle 30 minutes. UI blurs PHI after 2 minutes of inactivity on staff screens (privacy screen) and re-shows on interaction.
9. **Access changes take effect immediately**: removing a care-team member or changing a role invalidates relevant sessions/caches; next request is denied.
10. **No shared or generic accounts**; service-to-service calls use separate credentials with the narrowest scope.

## 6. Policy sketch

```ts
// src/server/policy/healthcare.ts
export function canHealth(user: PolicyUser, action: HealthAction, r: HealthResource, ctx: HealthCtx): boolean {
  const onTeam    = ctx.careTeamActive;          // loaded by query, not trusted from client
  const emergency = ctx.emergencyActive;
  switch (action) {
    case "patient:read:clinical":
    case "intake:read":
    case "note:read":
      return (user.role === "CLINICIAN" && (onTeam || emergency))
          || (user.role === "PATIENT" && r.patientUserId === user.id && action === "intake:read");
    case "document:view":
    case "document:download":
      if (user.role === "PATIENT")    return r.patientUserId === user.id && (r.uploadedBySelf || r.sharedWithPatient);
      if (user.role === "FRONT_DESK") return ["ID_CARD", "INSURANCE_CARD"].includes(r.category!);
      if (user.role === "CLINICIAN")  return onTeam || emergency;
      return false;
    case "ai:summarise":
      return user.role === "CLINICIAN" && onTeam && ctx.vendorAiAllowed;
    // … every action in §3, default false
    default:
      return false;
  }
}
```

Decision record: [ADR-007](../adr/ADR-007-care-team-access-and-emergency.md)
