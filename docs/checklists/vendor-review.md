# Checklist — Vendor Review (any service that might receive PHI)

Engineering completes the technical part; compliance completes the contract part. A vendor is not enabled until both are done.

## Technical (engineering)
- [ ] What exactly would it receive? List fields and data classes
- [ ] Can we send less (minimise) or nothing (redesign)?
- [ ] Transport: HTTPS, allowlisted host, certificate validation
- [ ] Integration only via the vendor gateway (no direct calls)
- [ ] Disclosure logging and audit in place
- [ ] Kill switch (feature flag) and behaviour when off
- [ ] Data region; retention and deletion options; training on customer data disabled
- [ ] Subprocessors listed
- [ ] Failure modes: timeouts, partial responses, no automatic resend of PHI
- [ ] Mock adapter for local/CI; no real keys in CI
- [ ] Row added to the vendor inventory in [H07](../healthcare/07-vendor-boundaries-baa.md)

## Contract & compliance (client privacy officer / counsel)
- [ ] Business associate status determined
- [ ] BAA signed — reference: ______
- [ ] Breach/incident notice terms acceptable
- [ ] Data return/deletion at contract end
- [ ] Decision recorded in the decision log ([H01](../healthcare/01-compliance-boundary-and-discovery.md))

## Sign-off
| Role | Name | Date |
|---|---|---|
| Architecture reviewer | | |
| Client privacy officer | | |
