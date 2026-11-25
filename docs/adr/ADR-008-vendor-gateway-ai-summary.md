# ADR-008: Vendor gateway for the AI intake-summary service

- Status: Accepted
- Date: Week 2, Tuesday

## Context

The scenario requires one external service that receives or processes ePHI. AI summarisation is useful to clinicians and is a realistic, high-risk example: PHI leaves our boundary, the vendor may retain data, and inputs are patient-controlled (prompt injection).

## Decision

- All outbound PHI goes through a single **vendor gateway** module; direct external HTTP calls from server code are forbidden (static check, HC-30).
- The gateway enforces: feature flag + recorded **BAA reference** (BAA gate), **minimised payload** (clinical fields, age band; identifiers removed and scrubbed), allowlisted HTTPS host, timeout, no resend, **disclosure log** + audit.
- Output is an untrusted, encrypted **draft** that a care-team clinician accepts or rejects.
- Default is off. Local and CI use a mock adapter.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| Self-hosted model | PHI stays in our boundary | Ops cost; still needs the same controls |
| Send full intake | Better summaries | Violates minimum necessary |
| Claim de-identification and skip the BAA | No contract needed | Free text cannot be reliably de-identified to Safe Harbor; unsafe assumption |

## Security consequences

- One choke point to review, test and turn off (HC-17, HC-18).
- Compliance must approve the vendor, BAA, retention and region before enabling (decision D-01).
- Prompt-injection risk contained by text-only rendering and human review (HC-19).
