import { NextResponse } from "next/server";

export const runtime = "nodejs";

/** Public liveness probe — wrapped with withApi() in J5. */
export async function GET() {
  return NextResponse.json({ status: "ok" });
}
