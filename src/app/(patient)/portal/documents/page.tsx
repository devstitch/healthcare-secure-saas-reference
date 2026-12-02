import Link from "next/link";
import type { PatientDocumentView } from "@/client/api/healthcare";
import { DocumentsPanel } from "@/components/portal/DocumentsPanel";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { getPortalDocumentsForPage } from "@/server/queries";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.portalDocuments,
};

export default async function PortalDocumentsPage() {
  const user = await getSessionUser();
  const { patient, documents } = await getPortalDocumentsForPage(user, "page");

  const initial: PatientDocumentView[] = documents.map((d) => ({
    id: d.id,
    category: d.category,
    mimeType: d.mimeType,
    sizeBytes: d.sizeBytes,
    scanStatus: d.scanStatus,
    sharedWithPatient: "sharedWithPatient" in d ? Boolean(d.sharedWithPatient) : false,
    createdAt: d.createdAt,
  }));

  return (
    <div
      className="relative mx-auto max-w-full space-y-6 px-4 py-10 sm:px-6"
      data-testid="portal-documents-page"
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
          <span className="font-medium text-[#0C5FFC]">Documents</span>
        </p>
        <h1 className="mt-2 text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
          Documents
        </h1>
        <p className="mt-1.5 text-sm text-[#64748B]">
          Your uploads and documents your care team has shared with you.
        </p>
      </div>

      <DocumentsPanel patientId={patient.id} initial={initial} />
    </div>
  );
}
