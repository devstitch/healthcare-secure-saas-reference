import { IdParam, UpdatePatientFrontDesk, UpdatePatientSelf } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as patients from "@/server/services/patients.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: true,
    params: IdParam,
    rateLimit: "default",
    route: "/api/patients/[id]",
  },
  async ({ user, params, requestId, request }) =>
    json(200, await patients.getPatient(user!, params.id, { requestId, ip: clientIp(request) })),
);

export const PATCH = withApi(
  {
    auth: ["FRONT_DESK", "PATIENT"],
    params: IdParam,
    body: UpdatePatientFrontDesk,
    rateLimit: "default",
    route: "/api/patients/[id]",
  },
  async ({ user, params, body, requestId, request }) => {
    const schema = user!.role === "PATIENT" ? UpdatePatientSelf : UpdatePatientFrontDesk;
    const parsed = schema.parse(body);
    return json(
      200,
      await patients.updatePatient(user!, params.id, parsed, {
        requestId,
        ip: clientIp(request),
      }),
    );
  },
);
