import Link from "next/link";
import type {
  FrontDeskPatientView,
  PatientAddress,
  PatientDocumentView,
} from "@/client/api/healthcare";
import { DeskPatientTabs } from "@/components/desk/DeskPatientTabs";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getDeskPatientPage } from "@/server/queries";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.deskPatient,
};

type Props = { params: Promise<{ id: string }> };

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

/** Opaque UUID — demographics + ID/insurance docs; intake status only (H21/H22 / HC-05). */
export default async function DeskPatientPage({ params }: Props) {
  const { id } = await params;
  const user = await getSessionUser();
  const { patient: raw, intakeStatus, documents: rawDocs } = await getDeskPatientPage(
    user,
    id,
    "page",
  );
  const desk = raw as FrontDeskPatientView;

  const patient: FrontDeskPatientView = {
    id: desk.id,
    mrn: desk.mrn,
    legalName: desk.legalName,
    dateOfBirth: desk.dateOfBirth,
    phone: desk.phone,
    email: desk.email,
    address: asAddress(desk.address),
    insuranceMemberIdLast4: desk.insuranceMemberIdLast4,
    emergencyContact: desk.emergencyContact,
    status: desk.status,
    version: desk.version,
  };

  const documents: PatientDocumentView[] = rawDocs.map((d) => ({
    id: d.id,
    category: d.category,
    mimeType: d.mimeType,
    sizeBytes: d.sizeBytes,
    scanStatus: d.scanStatus,
    sharedWithPatient: "sharedWithPatient" in d ? Boolean(d.sharedWithPatient) : false,
    createdAt: d.createdAt,
  }));

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10" data-testid="desk-patient-page">
      <div>
        <p className="text-xs text-[var(--sf-muted)]">
          <Link href="/desk" className="hover:underline">
            Front desk
          </Link>
          {" / "}
          <Link href="/desk/patients" className="hover:underline">
            Patients
          </Link>
          {" / "}
          Patient
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Patient
        </h1>
      </div>

      <DeskPatientTabs patient={patient} intakeStatus={intakeStatus} documents={documents} />
    </div>
  );
}
