import { RegisterPatientForm } from "@/components/desk/RegisterPatientForm";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";

export const metadata = {
  title: HEALTHCARE_PAGE_TITLES.deskRegister,
};

export default function DeskRegisterPatientPage() {
  return (
    <div
      className="mx-auto max-w-full space-y-6 px-4 py-8 sm:px-6 sm:py-10"
      data-testid="desk-register-page"
    >
      <div>
        <h1 className="text-[1.875rem] font-semibold leading-tight tracking-tight text-[#0F172A] [font-family:var(--font-home-display),system-ui,sans-serif]">
          Register patient
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#64748B]">
          Enter patient information to register a new patient in the system.
        </p>
      </div>

      <RegisterPatientForm />
    </div>
  );
}
