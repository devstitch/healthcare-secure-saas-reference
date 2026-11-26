export const metadata = {
  title: "My patients — SecureFlow",
};

/** FH-21 stub until H23 clinician chart screens land. */
export default function ClinicianCarePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" data-testid="clinician-care">
      <h1 className="font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
        My patients
      </h1>
      <p className="mt-2 text-sm text-[var(--sf-muted,#5b6475)]">
        Your care-team patient list will appear here.
      </p>
    </div>
  );
}
