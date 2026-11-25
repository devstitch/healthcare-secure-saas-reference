# H10 — Incident & Breach Awareness and Escalation

Engineers **detect, contain, preserve and escalate**. Engineers do **not** decide whether an incident is a reportable breach — the client's privacy officer and counsel do, using the Breach Notification Rule's risk assessment.

## 1. What counts as a potential incident (escalate all of these)

- Any unauthorised access, use or disclosure of PHI — including a staff member viewing a patient without a reason, a cross-patient bug, or PHI sent to the wrong vendor/recipient.
- PHI found in logs, error trackers, analytics, CI output, tickets, chat, screenshots or Git history.
- Lost/stolen device with access to PHI; leaked credentials or API keys with PHI access.
- Audit chain verification failure; unexplained data change; ransomware/malware indicators.
- A vendor tells us they had an incident.

## 2. First hour — engineering runbook

| Step | Action |
|---|---|
| 1. Contain | Disable the feature/account/key; turn off vendor flag; revoke sessions; block the IP if attack |
| 2. Preserve | Do **not** delete logs or data. Export relevant audit events (with chain hashes), app logs, deploy history; take snapshots |
| 3. Record | Start an incident record: time discovered, who discovered, what is known, systems, initial scope (patients affected — counts, not names) |
| 4. Escalate | Notify DevStitch security lead **and** the client's privacy/security officer through the agreed channel within the contract window (decision D-05). BAAs typically define this window |
| 5. Communicate carefully | Use "potential incident". No statements to patients, media or regulators from engineering |

## 3. After containment

- Scope with audit queries: which patients, which fields, which actors, which time window.
- Root cause and fix; regression test; add detection rule if missing.
- Blameless post-incident review using Week 1's postmortem format.
- Provide the client with the facts they need for their assessment (what data, whether it was encrypted with keys not compromised, who accessed it, whether it was viewed or only exposed).

## 4. Regulatory context (for awareness only)

- Notifications follow discovery of a breach of **unsecured** PHI: individuals without unreasonable delay and no later than 60 days; HHS within 60 days for 500 or more individuals (smaller breaches logged and reported annually); prominent media when more than 500 residents of a state or jurisdiction are affected.
- A business associate must notify the covered entity without unreasonable delay and no later than 60 days after discovery — contracts usually require much faster notice.
- Encryption consistent with HHS guidance can mean data is not "unsecured", which is why key separation and evidence of encryption matter.

## 5. Detection sources in SecureFlow

Alert rules in [06-audit-controls.md](06-audit-controls.md) · canary checks in CI and production log scanning · audit chain verification · vendor gateway blocked-disclosure events · failed login / MFA spikes · document integrity job failures.
