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
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10" data-testid="portal-documents-page">
      <div>
        <p className="text-xs text-[var(--sf-muted)]">
          <Link href="/portal" className="hover:underline">
            My care
          </Link>
          {" / "}
          Documents
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Documents
        </h1>
        <p className="mt-1 text-sm text-[var(--sf-muted)]">
          Your uploads and documents your care team has shared with you.
        </p>
      </div>

      <DocumentsPanel patientId={patient.id} initial={initial} />
    </div>
  );
}
