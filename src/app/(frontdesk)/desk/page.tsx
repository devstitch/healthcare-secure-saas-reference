export const metadata = {
  title: "Front desk — SecureFlow",
};

/** FH-21 stub until H21 front-desk screens land. */
export default function FrontDeskPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" data-testid="front-desk">
      <h1 className="font-[family-name:var(--font-home-display)] text-2xl font-semibold text-[var(--sf-ink)]">
        Front desk
      </h1>
      <p className="mt-2 text-sm text-[var(--sf-muted,#5b6475)]">
        Patient registration and scheduling will appear here.
      </p>
    </div>
  );
}
