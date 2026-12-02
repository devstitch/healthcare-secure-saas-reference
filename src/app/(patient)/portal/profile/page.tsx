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
    <div
      className="relative mx-auto max-w-full space-y-6 px-4 py-10 sm:px-6"
      data-testid="patient-profile"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-[28rem] overflow-hidden"
      >
        <div className="absolute -right-16 -top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(12,95,252,0.12)_0%,transparent_70%)]" />
        <div className="absolute right-24 top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(21,185,254,0.10)_0%,transparent_70%)]" />
      </div>

      <div>
        <p className="text-[0.75rem] text-[#64748B]">
          <Link href="/portal" className="hover:text-[#0C5FFC] hover:underline">
            My care
          </Link>
          {" / "}
          <span className="font-medium text-[#0C5FFC]">Profile</span>
        </p>
        <h1 className="mt-2 text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
          My profile
        </h1>
        <p className="mt-2 text-sm text-[#64748B]">
          Update phone, email, and address only. Insurance shows last four digits.
        </p>
      </div>

      <PatientProfileForm initial={patient} />
    </div>
  );
}
