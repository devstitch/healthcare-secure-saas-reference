import type { Metadata } from "next";
import { DocList, DocSection, LegalDocShell } from "@/components/home/LegalDocShell";

export const metadata: Metadata = {
  title: "Privacy Policy · SecureFlow",
  description:
    "How SecureFlow handles personal data in this secure-engineering reference: classification, masking, encryption, retention, and access.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalDocShell
      eyebrow="Security & legal"
      title="Privacy Policy"
      description="SecureFlow is a DevStitch secure-engineering reference for client onboarding and document intake. This page describes how personal data is classified and handled in the reference implementation — not a production SaaS privacy notice for a live product."
    >
      <DocSection title="1. Scope">
        <p>
          This policy covers data processed by the SecureFlow reference application: account
          credentials, case intake fields, uploaded documents, session metadata, and append-only
          audit events. Synthetic seed data (Faker) is used for demos; do not load real personal
          data into local or shared environments.
        </p>
      </DocSection>

      <DocSection title="2. Data we process">
        <DocList
          items={[
            "Account: email and Argon2id password hash (never returned to the client).",
            "Case PII: full name, date of birth, phone, address, and free-text reason.",
            "Sensitive: national ID encrypted at rest (AES-256-GCM); only last-4 stored in clear for masked views.",
            "Documents: private object storage with sanitised filenames; downloads use short-lived signed URLs.",
            "Operational: role, session idle/absolute timers, and audit events (who did what, without PII payloads).",
          ]}
        />
      </DocSection>

      <DocSection title="3. How data is protected">
        <DocList
          items={[
            "Classification drives handling — public, internal, PII, sensitive, and secret each have explicit rules.",
            "Authorization runs only on the server via policy (can(), scoped lists, role DTOs). The browser is never trusted.",
            "TEAM views mask phone and national ID by default; reveal requires a reason, is rate-limited, and is audited.",
            "Sessions use HttpOnly cookies (sf_session); tokens are never stored in localStorage or sessionStorage.",
            "Logs redact passwords, tokens, cookies, PII, national IDs, and signed URLs.",
          ]}
        />
      </DocSection>

      <DocSection title="4. Who can access what">
        <DocList
          items={[
            "CUSTOMER: own cases only.",
            "TEAM: assigned cases with masked sensitive fields unless an audited reveal is granted.",
            "ADMIN: user management, assignment, case oversight, and the append-only audit viewer.",
            "DevStitch / operators: production access must follow the client–DevStitch–vendor responsibility matrix; this reference does not grant production privileges by itself.",
          ]}
        />
      </DocSection>

      <DocSection title="5. Retention (reference defaults)">
        <p>
          Demo retention values are documented for learning and may be confirmed per deployment:
          closed-case PII and documents after a short post-close window; audit events longer;
          sessions until expiry plus cleanup; application logs briefly. Deletion must cover database
          rows and storage objects together.
        </p>
      </DocSection>

      <DocSection title="6. Your rights in a real deployment">
        <p>
          A production operator would need processes for access, correction, and deletion requests.
          In this reference, account deactivation and session invalidation are enforced on the
          server; there is no public self-service export portal beyond role-scoped DTOs.
        </p>
      </DocSection>

      <DocSection title="7. Contact">
        <p>
          Questions about this reference implementation should go to your DevStitch contact. Do not
          submit real national IDs, medical records, or production secrets into SecureFlow demos.
        </p>
      </DocSection>
    </LegalDocShell>
  );
}
