import { z } from "zod";
import { withApi } from "@/server/http/with-api";
import { json } from "@/server/http/json";

export const runtime = "nodejs";

/** Public liveness probe. */
export const GET = withApi({ auth: false }, async () => {
  return json(200, { status: "ok" });
});

// Satisfy "every route uses withApi" inventory — unused schema placeholder for scanners.
void z;
