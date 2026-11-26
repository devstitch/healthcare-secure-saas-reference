import { IdParam, UpdatePatientFrontDesk, UpdatePatientSelf } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { ValidationFailedError } from "@/server/http/errors";
import { json } from "@/server/http/json";
import { withApi, zodIssues } from "@/server/http/with-api";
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
    // Patients may change contact fields only. A forbidden field is a 400 with field paths
    // (never values) — not a thrown ZodError, which would surface as a 500 (J21-T6).
    const schema = user!.role === "PATIENT" ? UpdatePatientSelf : UpdatePatientFrontDesk;
    const result = schema.safeParse(body);
    if (!result.success) throw new ValidationFailedError(zodIssues(result.error));
    const parsed = result.data;
    return json(
      200,
      await patients.updatePatient(user!, params.id, parsed, {
        requestId,
        ip: clientIp(request),
      }),
    );
  },
);
