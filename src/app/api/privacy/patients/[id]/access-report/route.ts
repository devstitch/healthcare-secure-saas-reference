import { z } from "zod";
import { IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as privacy from "@/server/services/privacy.service";

export const runtime = "nodejs";

const AccessReportQuery = z
  .object({
    format: z.enum(["json", "csv"]).optional(),
  })
  .strict();

function toCsv(
  rows: Array<{
    actorRole: string | null;
    actorDisplayName: string;
    action: string;
    at: string;
    emergency: boolean;
    outcome: string;
  }>,
): string {
  const header = "at,actorRole,actorDisplayName,action,outcome,emergency";
  const escape = (v: string) => `"${v.replaceAll('"', '""')}"`;
  const lines = rows.map((r) =>
    [
      escape(r.at),
      escape(r.actorRole ?? ""),
      escape(r.actorDisplayName),
      escape(r.action),
      escape(r.outcome),
      r.emergency ? "true" : "false",
    ].join(","),
  );
  return [header, ...lines].join("\n");
}

export const GET = withApi(
  {
    auth: ["PRIVACY_OFFICER"],
    params: IdParam,
    query: AccessReportQuery,
    rateLimit: "default",
    route: "/api/privacy/patients/[id]/access-report",
  },
  async ({ user, params, query, requestId, request }) => {
    const rows = await privacy.patientAccessReport(user!, params.id, {
      requestId,
      ip: clientIp(request),
    });
    if (query.format === "csv") {
      const body = toCsv(rows);
      return new Response(body, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="access-report.csv"',
          "Cache-Control": "no-store",
        },
      });
    }
    return json(200, rows);
  },
);
