/**
 * script-src for the per-request CSP nonce.
 * Next.js dev compiles client modules with eval(); production bundles do not.
 * NODE_ENV is read here so middleware.ts stays free of process.env (J3-T9).
 */
export function scriptSrc(nonce) {
  const devEval = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  return `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${devEval}`;
}
