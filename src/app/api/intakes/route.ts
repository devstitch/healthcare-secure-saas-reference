import { CreateIntake } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as intakes from "@/server/services/intakes.service";

export const runtime = "nodejs";

export const POST = withApi(
  {
    auth: ["PATIENT"],
    body: CreateIntake,
    rateLimit: "default",
    route: "/api/intakes",
  },
  async ({ user, body, requestId, request }) =>
    json(201, await intakes.createIntake(user!, body, { requestId, ip: clientIp(request) })),
);
