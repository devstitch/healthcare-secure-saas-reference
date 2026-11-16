import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";

export const runtime = "nodejs";

export const GET = withApi(
  { auth: true, rateLimit: "default", route: "/api/me" },
  async ({ user }) => {
    return json(200, {
      id: user!.id,
      email: user!.email,
      role: user!.role,
    });
  },
);
