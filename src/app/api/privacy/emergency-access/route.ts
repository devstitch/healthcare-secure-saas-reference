import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as emergency from "@/server/services/emergency.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: ["PRIVACY_OFFICER"],
    rateLimit: "default",
    route: "/api/privacy/emergency-access",
  },
  async ({ user }) => json(200, await emergency.listEmergencyQueue(user!)),
);
