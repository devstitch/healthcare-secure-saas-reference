import { notFound } from "next/navigation";
import { PrivacyAccessReport } from "@/components/privacy/PrivacyAccessReport";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.privacyAccessReport,
};

type Props = {
  params: Promise<{ id: string }>;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function PrivacyPatientAccessReportPage({ params }: Props) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <PrivacyAccessReport patientId={id} />
    </div>
  );
}
