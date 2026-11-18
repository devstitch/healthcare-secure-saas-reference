import type { Metadata } from "next";
import { DocList, DocSection, LegalDocShell } from "@/components/home/LegalDocShell";

export const metadata: Metadata = {
  title: "Security Architecture · SecureFlow",
  description:
    "SecureFlow security architecture: trust boundaries, withApi pipeline, policy, crypto, storage, audit, and headers.",
};

export default function SecurityArchitecturePage() {
  return (
    <LegalDocShell
      eyebrow="Security & legal"
      title="Security Architecture"
      description="SecureFlow is one Next.js application for UI and API. Every security control is meant to be provable: if you remove the control, an automated test should fail."
    >
      <DocSection title="1. Trust boundaries">
        <DocList
          items={[
            "TB1 — Untrusted browser: Client Components, forms, and fetch calls. Nothing from the request body is trusted for identity or role.",
            "TB2 — Next.js server: middleware (request ID, CSP, security headers), Route Handlers via withApi(), Server Components, and src/server services.",
            "TB3 — Data stores: PostgreSQL (users, cases, audit) and private MinIO/S3 object storage.",
            "TB4 — Third parties: stubbed in Week 1; only redacted data may leave the trust boundary later.",
          ]}
        />
      </DocSection>

      <DocSection title="2. Request pipeline">
        <p>
          Mutations go through Route Handlers only (no Server Actions in the Week 1 contract).{" "}
          <code className="rounded bg-[var(--sf-surface)] px-1.5 py-0.5 text-[0.8125rem] text-[var(--sf-ink)]">
            withApi()
          </code>{" "}
          enforces authentication, Origin checks on state-changing methods, Zod validation (unknown
          keys rejected), rate limits, and consistent error envelopes with a request ID.
        </p>
      </DocSection>

      <DocSection title="3. Authorization model">
        <DocList
          items={[
            "All decisions flow through src/server/policy — can(), loadAuthorizedCase(), and scoped lists.",
            "Owner, actor, and role always come from the server session, never from the client payload.",
            "Responses and Server Component data use role DTOs; Prisma models never cross to the browser.",
            "404 and “not allowed to see” are indistinguishable by design.",
          ]}
        />
      </DocSection>

      <DocSection title="4. Sessions, crypto, and storage">
        <DocList
          items={[
            "Session: 32-byte CSPRNG token; only SHA-256(token) stored; HttpOnly SameSite=Lax cookie; idle 30 min / absolute 8 h.",
            "Passwords: Argon2id with OWASP-oriented parameters; generic login/register responses to avoid enumeration.",
            "National ID: AES-256-GCM with per-value IV and case-ID AAD; decrypt only on audited reveal paths.",
            "Files: extension + magic-byte checks, private keys, ≤ 60 s signed download URLs, never served from the app origin as public objects.",
          ]}
        />
      </DocSection>

      <DocSection title="5. Audit and fail-closed reads">
        <p>
          State changes and audit events commit in one database transaction. Sensitive reads
          (reveal, download URL) fail closed if the audit write cannot complete. Admins review an
          append-only catalogue including login, case lifecycle, reveal, download, break-glass, and
          access-denied events.
        </p>
      </DocSection>

      <DocSection title="6. Browser and transport hardening">
        <DocList
          items={[
            "Per-request CSP nonce in middleware; frame-ancestors none; nosniff; Referrer-Policy no-referrer.",
            "HSTS on non-local environments; Cache-Control no-store on responses that may contain PII.",
            "UI actions are driven by allowedActions from the server — the client cannot invent privileged controls.",
          ]}
        />
      </DocSection>

      <DocSection title="7. Source of truth">
        <p>
          Implementation must match the docs contract (architecture, data-flow trust boundaries,
          access control, security approach, API contract, and implementation rules). Deviations
          require an ADR and architecture-review approval.
        </p>
      </DocSection>
    </LegalDocShell>
  );
}
