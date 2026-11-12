# 02 — Responsibility Matrix (Client / DevStitch / Vendor)

**Owner:** Product Lead · **Reviewer:** Principal Engineer

In real engagements, many security failures happen in the gaps between parties ("we thought you were doing that"). This matrix makes each responsibility explicit.

| Area | Client | DevStitch | Vendor (cloud, storage, email, AI) |
|---|---|---|---|
| Data ownership & lawful basis | **Owns and decides** | Advises, implements | — |
| Data classification & retention policy | Approves | Proposes, implements | — |
| Application access-control model | Approves role model | **Designs, builds, tests** | — |
| Infrastructure security | Approves | Configures securely (IaC) | Physical, hypervisor, managed service |
| Production data access | **Grants / revokes** | Break-glass only, time-boxed, logged | Per vendor DPA |
| Secrets & encryption keys | Owns production accounts | Uses via secret store; no personal copies | KMS / secret store |
| Vulnerability management | Accepts risk decisions | Scans, patches, reports | Patches managed services |
| Incident response | Notifies regulators / users | Detects, investigates, fixes | Notifies us of incidents on their side |
| Backups & restore | Defines RPO/RTO | Implements and tests restore | Provides durability |
| User offboarding | Tells us who leaves | Removes access same day | — |

## Engagement scenarios to agree with every client

1. Who approves an engineer's access to production data, and how long does it last?
2. Who tells end users and regulators if there is a breach, and within what time?
3. Which vendors will process client data, and has the client approved each one?
4. Who holds the production cloud account root/owner credentials?
5. What happens to data and access when the engagement ends?

## How this applies to SecureFlow

- DevStitch builds and tests the access controls (docs 06, 07).
- The "client" is simulated by Product Lead for approval decisions.
- Supabase is the database, authentication and storage vendor (ADR-005, Proposed). Locally it runs via the Supabase CLI with synthetic data only; a hosted Supabase project would need a DPA, a region decision and client approval before any real data. Supabase is responsible for the managed Postgres, Auth and Storage services; DevStitch is responsible for RLS policies, grants, bucket privacy and key handling.
- In Week 2 an AI vendor is added and must appear in this table before any data is sent to it.
