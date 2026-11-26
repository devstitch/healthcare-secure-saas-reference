export const metadata = {
  title: "My care — SecureFlow",
};

/** FH-21 stub until H18 patient portal screens land. */
export default function PatientPortalPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" data-testid="patient-portal">
      <h1 className="font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
        My care
      </h1>
      <p className="mt-2 text-sm text-[var(--sf-muted,#5b6475)]">
        Your appointments, intake forms, and documents will appear here.
      </p>
    </div>
  );
}
