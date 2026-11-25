import { http, HttpResponse } from "msw";
import {
  mockAdminUsers,
  mockCustomerCase,
  mockCustomerCaseInfoRequested,
  mockCustomerCasePage,
  mockMeTeam,
  mockTeamCase,
} from "./fixtures";

const CASE_ID = mockTeamCase.id;
const DOC_ID = mockTeamCase.documents[0]!.id;

function error(
  status: number,
  code: string,
  message: string,
  requestId = "mock-req",
  fields?: { path: string; issue: string }[],
) {
  return HttpResponse.json(
    { error: { code, message, requestId, ...(fields ? { fields } : {}) } },
    { status },
  );
}

/**
 * MSW handlers aligned with docs/10 (H3).
 * Use `X-Mock-Scenario` on requests to exercise error cases from screens/tests.
 */
export const handlers = [
  http.get("/api/health", () => HttpResponse.json({ status: "ok" })),

  http.post("/api/auth/register", async ({ request }) => {
    // Both new and existing emails get the same HTTP outcome for UI purposes.
    const scenario = request.headers.get("X-Mock-Scenario");
    if (scenario === "existing-email" || scenario === "new-email") {
      return HttpResponse.json({ ok: true }, { status: 201 });
    }
    return HttpResponse.json({ ok: true }, { status: 201 });
  }),
  http.post("/api/auth/login", async ({ request }) => {
    if (request.headers.get("X-Mock-Scenario") === "rate-limit") {
      return HttpResponse.json(
        { error: { code: "RATE_LIMITED", message: "Too many attempts", requestId: "mock-429" } },
        { status: 429, headers: { "Retry-After": "120" } },
      );
    }
    if (request.headers.get("X-Mock-Scenario") === "bad-credentials") {
      return error(401, "UNAUTHENTICATED", "Invalid email or password", "mock-401");
    }
    return HttpResponse.json({ ok: true });
  }),
  http.post("/api/auth/logout", () => new HttpResponse(null, { status: 204 })),

  http.get("/api/me", ({ request }) => {
    if (request.headers.get("X-Mock-Scenario") === "unauthenticated") {
      return error(401, "UNAUTHENTICATED", "Not authenticated", "mock-me-401");
    }
    return HttpResponse.json(mockMeTeam);
  }),

  http.get("/api/cases", ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const size = Number(url.searchParams.get("size") ?? "20");
    if (request.headers.get("X-Mock-Scenario") === "customer-list") {
      return HttpResponse.json(mockCustomerCasePage(page, size));
    }
    if (request.headers.get("X-Mock-Scenario") === "empty-list") {
      return HttpResponse.json({ items: [], page: 1, size, total: 0 });
    }
    return HttpResponse.json({ items: [mockTeamCase], page: 1, size: 20, total: 1 });
  }),
  http.post("/api/cases", async ({ request }) => {
    if (request.headers.get("X-Mock-Scenario") === "validation") {
      return error(400, "VALIDATION_FAILED", "Validation failed", "mock-val", [
        { path: "phone", issue: "invalid_format" },
      ]);
    }
    const body = (await request.json()) as Record<string, unknown>;
    const nationalId =
      typeof body.nationalId === "string" && body.nationalId.length >= 4
        ? `•••• ${body.nationalId.slice(-4)}`
        : mockCustomerCase.nationalId;
    return HttpResponse.json(
      {
        ...mockCustomerCase,
        fullName: typeof body.fullName === "string" ? body.fullName : mockCustomerCase.fullName,
        nationalId,
        status: "DRAFT",
      },
      { status: 201 },
    );
  }),
  http.get("/api/cases/:id", ({ params, request }) => {
    const scenario = request.headers.get("X-Mock-Scenario");
    if (scenario === "not-found") return error(404, "NOT_FOUND", "Resource not found");
    if (scenario === "forbidden") return error(403, "FORBIDDEN", "Forbidden");
    if (scenario === "readonly") {
      return HttpResponse.json({
        ...mockCustomerCase,
        id: String(params.id),
        status: "IN_REVIEW",
        allowedActions: [],
      });
    }
    if (scenario === "customer") {
      return HttpResponse.json({ ...mockCustomerCase, id: String(params.id) });
    }
    if (scenario === "info-requested") {
      return HttpResponse.json({ ...mockCustomerCaseInfoRequested, id: String(params.id) });
    }
    if (params.id !== CASE_ID) return error(404, "NOT_FOUND", "Resource not found");
    return HttpResponse.json(mockTeamCase);
  }),
  http.patch("/api/cases/:id", async ({ request }) => {
    if (request.headers.get("X-Mock-Scenario") === "validation") {
      return error(400, "VALIDATION_FAILED", "Validation failed", "mock-val", [
        { path: "phone", issue: "invalid_format" },
      ]);
    }
    const body = (await request.json()) as Record<string, unknown>;
    const nationalId =
      typeof body.nationalId === "string" && body.nationalId.length >= 4
        ? `•••• ${body.nationalId.slice(-4)}`
        : mockCustomerCase.nationalId;
    return HttpResponse.json({
      ...mockCustomerCase,
      ...("fullName" in body && typeof body.fullName === "string"
        ? { fullName: body.fullName }
        : {}),
      nationalId,
    });
  }),
  http.post("/api/cases/:id/transitions", async ({ request }) => {
    const scenario = request.headers.get("X-Mock-Scenario");
    if (scenario === "conflict" || scenario === "no-documents") {
      return error(409, "INVALID_TRANSITION", "At least one document required");
    }
    const body = (await request.json()) as { to?: string };
    return HttpResponse.json({ id: CASE_ID, status: body.to ?? "SUBMITTED" });
  }),
  http.post("/api/cases/:id/reveal", async ({ request }) => {
    const scenario = request.headers.get("X-Mock-Scenario");
    if (scenario === "rate-limit") {
      return error(429, "RATE_LIMITED", "Too many reveals");
    }
    if (scenario === "forbidden") return error(403, "FORBIDDEN", "Forbidden");
    if (scenario === "not-found") return error(404, "NOT_FOUND", "Resource not found");
    const body = (await request.json()) as { field?: string };
    if (body.field === "phone") {
      return HttpResponse.json(
        { field: "phone", value: "+14155550147" },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (body.field === "address") {
      return HttpResponse.json(
        {
          field: "address",
          value: { line1: "1 Main St", city: "Springfield", country: "US" },
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    return HttpResponse.json(
      { field: "nationalId", value: "AB-1234-4417" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }),
  http.post("/api/cases/:id/notes", async ({ request }) => {
    const body = (await request.json()) as { body?: string };
    return HttpResponse.json(
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        body: typeof body.body === "string" ? body.body : "",
        createdAt: new Date().toISOString(),
      },
      { status: 201 },
    );
  }),
  http.get("/api/cases/:id/documents", () =>
    HttpResponse.json({ items: mockTeamCase.documents }),
  ),
  http.post("/api/cases/:id/documents", ({ request }) => {
    const scenario = request.headers.get("X-Mock-Scenario");
    if (scenario === "too-large") return error(413, "PAYLOAD_TOO_LARGE", "File too large");
    if (scenario === "bad-type") return error(415, "UNSUPPORTED_MEDIA", "Unsupported type");
    if (scenario === "too-many") return error(409, "INVALID_TRANSITION", "Too many documents");
    return HttpResponse.json(
      {
        id: "9b2e0000-0000-4000-8000-000000000009",
        name: "id-scan.pdf",
        sizeBytes: 182034,
        scanStatus: "PENDING",
      },
      { status: 201 },
    );
  }),

  http.get("/api/documents/:id/download-url", ({ params }) => {
    if (params.id !== DOC_ID) return error(404, "NOT_FOUND", "Resource not found");
    return HttpResponse.json({
      url: "https://storage.example.test/signed?X-Amz-Expires=60",
      expiresInSeconds: 60,
    });
  }),

  http.post("/api/admin/cases/:id/assign", () => HttpResponse.json(mockTeamCase)),
  http.post("/api/admin/break-glass", async ({ request }) => {
    const body = (await request.json()) as { reason?: string };
    if (typeof body.reason === "string" && body.reason.trim().length < 20) {
      return error(400, "VALIDATION_FAILED", "Validation failed", "bg-val", [
        { path: "reason", issue: "too_short" },
      ]);
    }
    return HttpResponse.json({
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    });
  }),
  http.get("/api/admin/users", () => HttpResponse.json({ items: mockAdminUsers })),
  http.patch("/api/admin/users/:id", async ({ params, request }) => {
    const body = (await request.json()) as { role?: string; isActive?: boolean };
    const existing = mockAdminUsers.find((u) => u.id === params.id) ?? mockAdminUsers[1]!;
    return HttpResponse.json({
      ...existing,
      ...(body.role ? { role: body.role } : {}),
      ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
    });
  }),
  http.get("/api/admin/audit", ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const size = Number(url.searchParams.get("size") ?? "20");
    const all = Array.from({ length: 25 }, (_, i) => ({
      id: `audit-${i + 1}`,
      at: `2026-01-${String((i % 28) + 1).padStart(2, "0")}T10:00:00.000Z`,
      actorId: mockMeTeam.id,
      actorRole: "CLINICIAN",
      action: i === 0 ? "ACCESS_DENIED" : i === 1 ? "BREAK_GLASS_STARTED" : "CASE_UPDATED",
      resourceType: "case",
      resourceId: mockTeamCase.id,
      outcome: i === 0 ? "DENY" : "ALLOW",
      reason: i === 0 ? "case:read" : i === 1 ? "emergency review" : "fields",
      requestId: `req-${i + 1}`,
    }));
    const start = (page - 1) * size;
    return HttpResponse.json({
      items: all.slice(start, start + size),
      page,
      size,
      total: all.length,
    });
  }),
];
