import Link from "next/link";
import type { PatientAddress, PatientSelfView } from "@/client/api/healthcare";
import { PatientProfileForm } from "@/components/portal/PatientProfileForm";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getMyPatientForPage } from "@/server/queries";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.portalProfile,
};

function asAddress(value: unknown): PatientAddress | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.line1 === "string" &&
    typeof v.city === "string" &&
    typeof v.country === "string"
  ) {
    return { line1: v.line1, city: v.city, country: v.country };
  }
  return null;
}

export default async function PatientProfilePage() {
  const user = await getSessionUser();
  const raw = (await getMyPatientForPage(user, "page")) as PatientSelfView & {
    address?: unknown;
  };
  const patient: PatientSelfView = {
    id: raw.id,
    mrn: raw.mrn,
    legalName: raw.legalName,
    dateOfBirth: raw.dateOfBirth,
    phone: raw.phone,
    email: raw.email,
    address: asAddress(raw.address),
    insuranceMemberIdLast4: raw.insuranceMemberIdLast4,
    status: raw.status,
    version: raw.version,
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10" data-testid="patient-profile">
      <div>
        <p className="text-xs text-[var(--sf-muted)]">
          <Link href="/portal" className="hover:underline">
            My care
          </Link>
          {" / "}
          Profile
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          My profile
        </h1>
        <p className="mt-2 text-sm text-[var(--sf-muted)]">
          Update phone, email, and address only. Insurance shows last four digits.
        </p>
      </div>
      <PatientProfileForm initial={patient} />
    </div>
  );
}
