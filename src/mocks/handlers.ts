import { http, HttpResponse } from "msw";
import { mockMeTeam, mockTeamCase } from "./fixtures";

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

  http.get("/api/cases", () =>
    HttpResponse.json({ items: [mockTeamCase], page: 1, size: 20, total: 1 }),
  ),
  http.post("/api/cases", async ({ request }) => {
    if (request.headers.get("X-Mock-Scenario") === "validation") {
      return error(400, "VALIDATION_FAILED", "Validation failed", "mock-val", [
        { path: "phone", issue: "invalid_format" },
      ]);
    }
    return HttpResponse.json({ ...mockTeamCase, status: "DRAFT" }, { status: 201 });
  }),
  http.get("/api/cases/:id", ({ params, request }) => {
    const scenario = request.headers.get("X-Mock-Scenario");
    if (scenario === "not-found") return error(404, "NOT_FOUND", "Resource not found");
    if (scenario === "forbidden") return error(403, "FORBIDDEN", "Forbidden");
    if (params.id !== CASE_ID) return error(404, "NOT_FOUND", "Resource not found");
    return HttpResponse.json(mockTeamCase);
  }),
  http.patch("/api/cases/:id", () => HttpResponse.json(mockTeamCase)),
  http.post("/api/cases/:id/transitions", ({ request }) => {
    if (request.headers.get("X-Mock-Scenario") === "conflict") {
      return error(409, "INVALID_TRANSITION", "Invalid transition");
    }
    return HttpResponse.json(mockTeamCase);
  }),
  http.post("/api/cases/:id/reveal", () =>
    HttpResponse.json(
      { field: "nationalId", value: "AB-1234-4417" },
      { headers: { "Cache-Control": "no-store" } },
    ),
  ),
  http.post("/api/cases/:id/notes", () =>
    HttpResponse.json({ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }, { status: 201 }),
  ),
  http.get("/api/cases/:id/documents", () =>
    HttpResponse.json({ items: mockTeamCase.documents }),
  ),
  http.post("/api/cases/:id/documents", ({ request }) => {
    const scenario = request.headers.get("X-Mock-Scenario");
    if (scenario === "too-large") return error(413, "PAYLOAD_TOO_LARGE", "File too large");
    if (scenario === "bad-type") return error(415, "UNSUPPORTED_MEDIA", "Unsupported type");
    if (scenario === "too-many") return error(409, "INVALID_TRANSITION", "Too many documents");
    return HttpResponse.json(mockTeamCase.documents[0], { status: 201 });
  }),

  http.get("/api/documents/:id/download-url", ({ params }) => {
    if (params.id !== DOC_ID) return error(404, "NOT_FOUND", "Resource not found");
    return HttpResponse.json({
      url: "https://storage.example.test/signed?X-Amz-Expires=60",
      expiresInSeconds: 60,
    });
  }),

  http.post("/api/admin/cases/:id/assign", () => HttpResponse.json(mockTeamCase)),
  http.post("/api/admin/break-glass", () =>
    HttpResponse.json({ expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() }),
  ),
  http.get("/api/admin/users", () =>
    HttpResponse.json({
      items: [
        {
          id: mockMeTeam.id,
          email: mockMeTeam.email,
          role: "TEAM",
          isActive: true,
          createdAt: "2026-01-01T00:00:00.000Z",
          lastLoginAt: null,
        },
      ],
    }),
  ),
  http.patch("/api/admin/users/:id", () =>
    HttpResponse.json({
      id: mockMeTeam.id,
      email: mockMeTeam.email,
      role: "TEAM",
      isActive: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      lastLoginAt: null,
    }),
  ),
  http.get("/api/admin/audit", () =>
    HttpResponse.json({ items: [], page: 1, size: 20, total: 0 }),
  ),
];
