import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Edge middleware: request ID and baseline security headers only.
 * Must NOT read the database or make authorization decisions (docs/03 §5).
 * Hassan adds the CSP nonce hook here.
 */
export function middleware(request: NextRequest) {
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("x-request-id", requestId);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
