import { z } from "zod";
import { CreateCase, Pagination } from "@/shared/schemas";
import { clientIp } from "@/server/http/client-ip";
import { ForbiddenError, ValidationFailedError } from "@/server/http/errors";
import { json } from "@/server/http/json";
import { withApi } from "@/server/http/with-api";
import * as casesService from "@/server/services/cases.service";

export const runtime = "nodejs";

/** Pagination only — reject ownerId/assignedToId widening filters. */
const ListQuery = Pagination.superRefine((val, ctx) => {
  const raw = val as Record<string, unknown>;
  for (const banned of ["ownerId", "assignedToId"]) {
    if (Object.prototype.hasOwnProperty.call(raw, banned)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [banned], message: "forbidden_field" });
    }
  }
});

export const GET = withApi(
  { auth: true, query: ListQuery, rateLimit: "default", route: "/api/cases" },
  async ({ user, query, requestId, request }) => {
    const url = new URL(request.url);
    for (const banned of ["ownerId", "assignedToId"]) {
      if (url.searchParams.has(banned)) {
        throw new ValidationFailedError([{ path: banned, issue: "forbidden_field" }]);
      }
    }
    return json(200, await casesService.listCases(user!, query, requestId));
  },
);

export const POST = withApi(
  {
    auth: true,
    body: CreateCase,
    rateLimit: "default",
    route: "/api/cases",
  },
  async ({ user, body, requestId, request }) => {
    if (user!.role !== "CUSTOMER") throw new ForbiddenError();
    const view = await casesService.createCase(user!, body, {
      requestId,
      ip: clientIp(request),
    });
    return json(201, view);
  },
);
