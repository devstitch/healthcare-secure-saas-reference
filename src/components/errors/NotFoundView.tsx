/**
 * Same UI for missing and forbidden resources (AC-01).
 * Never hint whether the record exists.
 */
export const NOT_FOUND_MESSAGE = "We couldn't find that page";

export function NotFoundView() {
  return (
    <main className="mx-auto max-w-lg space-y-2 py-16 text-center">
      <h1 className="text-2xl font-semibold">{NOT_FOUND_MESSAGE}</h1>
      <p className="text-sm text-muted-foreground">
        Check the address or return to your home area.
      </p>
    </main>
  );
}
