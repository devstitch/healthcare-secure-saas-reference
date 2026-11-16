import { IdParam, UpdateCase } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { ValidationFailedError } from "@/server/http/errors";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as casesService from "@/server/services/cases.service";

export const runtime = "nodejs";

export const GET = withApi(
  { auth: true, params: IdParam, rateLimit: "default", route: "/api/cases/[id]" },
  async ({ user, params, requestId, request }) => {
    const view = await casesService.getCase(user!, params.id, {
      requestId,
      ip: clientIp(request),
    });
    return json(200, view);
  },
);

export const PATCH = withApi(
  {
    auth: true,
    params: IdParam,
    body: UpdateCase,
    rateLimit: "default",
    route: "/api/cases/[id]",
  },
  async ({ user, params, body, requestId, request }) => {
    // Belt-and-braces mass-assignment check on raw keys (schema already strict).
    for (const banned of ["status", "ownerId", "assignedToId", "role"]) {
      if (Object.prototype.hasOwnProperty.call(body, banned)) {
        throw new ValidationFailedError([{ path: banned, issue: "forbidden_field" }]);
      }
    }
    const view = await casesService.updateCase(user!, params.id, body, {
      requestId,
      ip: clientIp(request),
    });
    return json(200, view);
  },
);
