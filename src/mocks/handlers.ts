import { http, HttpResponse } from "msw";
import { mockAdminUsers, mockMeTeam, mockTeamCase } from "./fixtures";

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
 * MSW handlers for platform auth/admin (Week 1 /api/cases handlers removed).
 * Use `X-Mock-Scenario` on requests to exercise error cases from screens/tests.
 */
export const handlers = [
  http.get("/api/health", () => HttpResponse.json({ status: "ok" })),

  http.post("/api/auth/register", async ({ request }) => {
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

  http.get("/api/documents/:id/download-url", ({ params }) => {
    if (params.id !== DOC_ID) return error(404, "NOT_FOUND", "Resource not found");
    return HttpResponse.json({
      url: "https://storage.example.test/signed?X-Amz-Expires=60",
      expiresInSeconds: 60,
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
      action: i === 0 ? "ACCESS_DENIED" : i === 1 ? "BREAK_GLASS_STARTED" : "LOGIN_SUCCESS",
      resourceType: "session",
      resourceId: mockTeamCase.id,
      outcome: i === 0 ? "DENY" : "ALLOW",
      reason: i === 0 ? "patient:read" : i === 1 ? "legacy" : "ok",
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
