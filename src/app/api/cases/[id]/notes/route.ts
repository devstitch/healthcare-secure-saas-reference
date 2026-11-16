import { IdParam, NoteBody } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as adminService from "@/server/services/admin.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: true,
    params: IdParam,
    body: NoteBody,
    rateLimit: "default",
    route: "/api/cases/[id]/notes",
  },
  async ({ user, params, body, requestId, request }) => {
    const out = await adminService.addNote(user!, params.id, body.body, {
      requestId,
      ip: clientIp(request),
    });
    return json(201, out);
  },
);
