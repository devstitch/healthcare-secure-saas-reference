import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Edge middleware: request ID and baseline security headers only.
 * Must NOT read the database or make authorization decisions (docs/03 §5).
 * Hassan adds the CSP nonce hook here.
 */
export function middleware(request: NextRequest) {
  const incoming = request.headers.get("x-request-id");
  const requestId = incoming && UUID_RE.test(incoming) ? incoming : crypto.randomUUID();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  response.headers.set("x-request-id", requestId);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Frame-Options", "DENY");

  // HSTS: set when request is HTTPS (production / tunneled). Avoid process.env here (R9 / Edge).
  if (request.nextUrl.protocol === "https:") {
    response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  // CSP nonce hook (Hassan): leave clearly marked.
  // const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  // response.headers.set("Content-Security-Policy", `script-src 'nonce-${nonce}' ...`);

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
