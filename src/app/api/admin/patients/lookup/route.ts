import { AdminPatientLookup } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as careTeam from "@/server/services/care-team.service";

export const runtime = "nodejs";

/** Admin patient lookup by exact legal name + MRN (ADR-011). POST so PHI stays out of the URL. */
export const POST = withApi(
  {
    auth: ["ADMIN"],
    body: AdminPatientLookup,
    rateLimit: "default",
    route: "/api/admin/patients/lookup",
  },
  async ({ user, body, requestId, request }) =>
    json(
      200,
      await careTeam.lookupPatientForAdmin(user!, body, { requestId, ip: clientIp(request) }),
    ),
);
