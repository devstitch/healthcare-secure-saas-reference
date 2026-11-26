import { DocumentCategoryEnum, IdParam } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { ValidationFailedError } from "@/server/http/errors";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import type { DocumentCategory } from "@/server/policy/healthcare";
import * as docs from "@/server/services/clinical-documents.service";

export const runtime = "nodejs";

export const GET = withApi(
  {
    auth: true,
    params: IdParam,
    rateLimit: "default",
    route: "/api/patients/[id]/documents",
  },
  async ({ user, params, requestId, request }) =>
    json(
      200,
      await docs.listClinicalDocuments(user!, params.id, {
        requestId,
        ip: clientIp(request),
      }),
    ),
);

export const POST = withApi(
  {
    auth: ["PATIENT", "FRONT_DESK", "CLINICIAN"],
    params: IdParam,
    multipart: true,
    bodyLimit: 20 * 1024 * 1024,
    rateLimit: "default",
    route: "/api/patients/[id]/documents",
  },
  async ({ user, params, requestId, request }) => {
    const form = await request.formData();
    const file = form.get("file");
    const categoryRaw = String(form.get("category") ?? "");
    const categoryParsed = DocumentCategoryEnum.safeParse(categoryRaw);
    if (!categoryParsed.success) {
      throw new ValidationFailedError([{ path: "category", issue: "invalid" }]);
    }
    if (!(file instanceof File)) {
      throw new ValidationFailedError([{ path: "file", issue: "required" }]);
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    return json(
      201,
      await docs.uploadClinicalDocument(
        user!,
        params.id,
        categoryParsed.data as DocumentCategory,
        { name: file.name, buffer },
        { requestId, ip: clientIp(request) },
      ),
    );
  },
);
