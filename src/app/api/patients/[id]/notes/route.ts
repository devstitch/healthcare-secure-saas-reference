import { CreateNote, IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as notes from "@/server/services/notes.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["CLINICIAN"],
    params: IdParam,
    body: CreateNote,
    rateLimit: "default",
    route: "/api/patients/[id]/notes",
  },
  async ({ user, params, body, requestId, request }) =>
    json(
      201,
      await notes.createNote(user!, params.id, body, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);
