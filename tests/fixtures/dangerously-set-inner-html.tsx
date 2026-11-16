/** Fixture for H1-T3 — ignored by normal lint; scanned with --no-ignore in the test. */
export function Dangerous({ html }: { html: string }) {
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
