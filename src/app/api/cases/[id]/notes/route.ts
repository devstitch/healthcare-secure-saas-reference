import { z } from "zod";
import { IdParam } from "@/shared/schemas";
import { trimmed } from "@/shared/schemas/common";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as adminService from "@/server/services/admin.service";

export const runtime = "nodejs";

const NoteBody = z.object({ body: trimmed(1, 2000) }).strict();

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
