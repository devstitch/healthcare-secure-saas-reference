import { AmendNote, IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as notes from "@/server/services/notes.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["CLINICIAN"],
    params: IdParam,
    body: AmendNote,
    rateLimit: "default",
    route: "/api/notes/[id]/amend",
  },
  async ({ user, params, body, requestId, request }) =>
    json(
      201,
      await notes.amendNote(user!, params.id, body, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
