import type { Metadata } from "next";
import { DocList, DocSection, LegalDocShell } from "@/components/home/LegalDocShell";

export const metadata: Metadata = {
  title: "Privacy Policy · SecureFlow",
  description:
    "How SecureFlow handles PHI in this secure-engineering reference: classification, masking, encryption, retention, and access.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalDocShell
      eyebrow="Security & legal"
      title="Privacy Policy"
      description="SecureFlow is a DevStitch secure-engineering reference for regulated patient intake. This page describes how personal and health data is classified and handled in the reference implementation — not a production SaaS privacy notice for a live product."
    >
      <DocSection title="1. Scope">
        <p>
          This policy covers data processed by the SecureFlow reference application: account
          credentials, patient demographics, appointments, intake forms, clinical notes, uploaded
          documents, session metadata, and append-only audit events. Synthetic seed data (Faker)
          is used for demos; do not load real personal or health data into local or shared
          environments.
        </p>
      </DocSection>

      <DocSection title="2. Data we process">
        <DocList
          items={[
            "Account: email and Argon2id password hash (never returned to the client).",
            "Demographics: legal name, date of birth, phone, address, and insurance identifiers (masked by role).",
            "Clinical: intake answers, notes, and documents — visible only to patients (own) and care-team clinicians.",
            "Documents: private object storage with sanitised filenames; downloads use short-lived signed URLs.",
            "Operational: role, MFA state, care-team membership, emergency grants, and audit events (who did what, without PHI payloads).",
          ]}
        />
      </DocSection>

      <DocSection title="3. How data is protected">
        <DocList
          items={[
            "Classification drives handling — public, internal, PII/PHI, sensitive, and secret each have explicit rules.",
            "Authorization runs only on the server via policy (canHealth(), care team, emergency). The browser is never trusted.",
            "Front desk, admin, and privacy never receive clinical content; insurance reveal requires a reason and re-masks.",
            "Sessions use HttpOnly cookies (sf_session); tokens are never stored in localStorage or sessionStorage.",
            "Every PHI read is audited before data returns. Logs redact passwords, tokens, cookies, PHI, and signed URLs.",
          ]}
        />
      </DocSection>

      <DocSection title="4. Who can access what">
        <DocList
          items={[
            "PATIENT: own record, appointments, intake, and shared documents only.",
            "FRONT_DESK: search, register, schedule, and demographics — no clinical chart content.",
            "CLINICIAN: care-team patients (or time-boxed emergency access); audited PHI reads.",
            "ADMIN: users, care team, legal hold, MFA reset — never clinical data.",
            "PRIVACY_OFFICER: audit explorer, access reports, emergency review — never clinical content.",
            "DevStitch / operators: production access must follow the responsibility matrix; this reference does not grant production privileges by itself.",
          ]}
        />
      </DocSection>

      <DocSection title="5. Retention (reference defaults)">
        <p>
          Demo retention values are documented for learning and may be confirmed per deployment:
          inactive patient records and documents after a documented window; audit events longer;
          sessions until expiry plus cleanup; application logs briefly. Deletion must cover database
          rows and storage objects together.
        </p>
      </DocSection>

      <DocSection title="6. Your rights in a real deployment">
        <p>
          A production operator would need processes for access, correction, and deletion requests.
          In this reference, account deactivation and session invalidation are enforced on the
          server; patients can view an access report of who opened their record.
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
