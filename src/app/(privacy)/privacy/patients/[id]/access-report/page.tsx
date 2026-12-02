import Link from "next/link";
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
    <div className="relative mx-auto max-w-full space-y-6 px-4 py-10 sm:px-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-[28rem] overflow-hidden"
      >
        <div className="absolute -right-16 -top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(12,95,252,0.12)_0%,transparent_70%)]" />
        <div className="absolute right-24 top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(21,185,254,0.10)_0%,transparent_70%)]" />
      </div>

      <p className="text-[0.75rem] text-[#64748B]">
        <Link href="/privacy" className="hover:text-[#0C5FFC] hover:underline">
          Privacy
        </Link>
        {" / "}
        <Link href="/privacy/audit" className="hover:text-[#0C5FFC] hover:underline">
          Audit explorer
        </Link>
        {" / "}
        <span className="font-medium text-[#0C5FFC]">Access report</span>
      </p>

      <PrivacyAccessReport patientId={id} />
    </div>
  );
}
