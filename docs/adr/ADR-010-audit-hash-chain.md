# ADR-010: Audit every PHI access in a hash-chained, append-only log

- Status: Accepted
- Date: Week 2, Tuesday

## Context

Week 1 audited state changes and some sensitive reads. Healthcare requires recording and examining **who viewed, changed, downloaded or shared** ePHI, and the log itself must be trustworthy.

## Decision

- Audit every PHI read (view, list with PHI, search, download, report), change, share, disclosure and denial, with `patientId` and no PHI values.
- Reads are audited before data is returned (fail closed).
- Append-only at DB privilege level; each row stores `prevHash` and `hash`; a verifier job checks the chain; a daily anchor of the latest hash is stored outside the database.
- Privacy-officer tools: explorer, per-patient access report, emergency review queue, alerts. Patients see their own access report.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Log PHI access to the application log | Easy | Mixed with debug logs; redaction conflicts; not tamper-evident |
| External immutable log service | Strong guarantees | New vendor in the PHI path (BAA); later option |
| Audit only changes | Smaller volume | Misses "who viewed", the core healthcare question |

## Security consequences

- Large volume of read events → indexes on `(patientId, at)` and `(actorId, at)`; retention separate from records.
- Serialised writes for the chain → small latency cost; acceptable at clinic scale.
- Evidence for HC-12, HC-13, HC-26.
