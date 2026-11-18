import type { Metadata } from "next";
import { HomeLanding } from "@/components/home/HomeLanding";

export const metadata: Metadata = {
  title: "SecureFlow — Secure client onboarding and document intake",
  description:
    "SecureFlow is a secure-engineering reference portal for client onboarding and document intake — role-based access, session security, field masking, and audited sensitive actions.",
  openGraph: {
    title: "SecureFlow — Secure client onboarding and document intake",
    description:
      "Client onboarding and document intake with provable security controls: roles, sessions, masking, and audit.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "SecureFlow — Secure client onboarding and document intake",
    description:
      "Client onboarding and document intake with provable security controls: roles, sessions, masking, and audit.",
  },
};

export default function HomePage() {
  return <HomeLanding />;
}
