import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { scriptSrc } from "../scripts/csp-script-src.mjs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Edge middleware: request ID and security headers (docs/03 §5, H14).
 * Must NOT read the database or make authorization decisions.
 */
export function middleware(request: NextRequest) {
  const incoming = request.headers.get("x-request-id");
  const requestId = incoming && UUID_RE.test(incoming) ? incoming : crypto.randomUUID();

  // Next extracts the nonce from the CSP on the *request* and stamps inline scripts.
  const nonce = btoa(crypto.randomUUID());
  // Week-1 same-origin API — connect-src 'self'. No 'unsafe-inline' in script-src.
  // 'strict-dynamic' lets nonce-bearing Next runtime load its chunk graph.
  const csp = [
    "default-src 'self'",
    scriptSrc(nonce),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  response.headers.set("x-request-id", requestId);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
  response.headers.set("Content-Security-Policy", csp);

  if (request.nextUrl.protocol === "https:") {
    response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
