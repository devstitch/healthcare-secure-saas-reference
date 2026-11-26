export const metadata = {
  title: "Privacy — SecureFlow",
};

/** FH-21 stub until H29 privacy officer screens land. */
export default function PrivacyHomePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" data-testid="privacy-home">
      <h1 className="font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
        Privacy
      </h1>
      <p className="mt-2 text-sm text-[var(--sf-muted,#5b6475)]">
        Audit explorer and emergency-access review will appear here.
      </p>
    </div>
  );
}
