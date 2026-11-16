import { IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { ValidationFailedError } from "@/server/http/errors";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as documentsService from "@/server/services/documents.service";

export const runtime = "nodejs";

export const GET = withApi(
  { auth: true, params: IdParam, rateLimit: "default", route: "/api/cases/[id]/documents" },
  async ({ user, params, requestId, request }) => {
    const items = await documentsService.listDocuments(user!, params.id, {
      requestId,
      ip: clientIp(request),
    });
    return json(200, { items });
  },
);

export const POST = withApi(
  {
    auth: true,
    params: IdParam,
    multipart: true,
    bodyLimit: 10 * 1024 * 1024,
    rateLimit: "default",
    route: "/api/cases/[id]/documents",
  },
  async ({ user, params, requestId, request }) => {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new ValidationFailedError([{ path: "file", issue: "required" }]);
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const meta = await documentsService.uploadDocument(
      user!,
      params.id,
      { name: file.name, buffer },
      { requestId, ip: clientIp(request) },
    );
    return json(201, meta);
  },
);
