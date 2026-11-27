import Link from "next/link";
import { RegisterPatientForm } from "@/components/desk/RegisterPatientForm";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.deskRegister,
};

export default function DeskRegisterPatientPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10" data-testid="desk-register-page">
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
          Register
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
          Register patient
        </h1>
      </div>

      <RegisterPatientForm />
    </div>
  );
}
