import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";
import { callRoute } from "../helpers/call-route";

describe("J1-T1 GET /api/health returns 200 {status:\"ok\"}", () => {
  it("J1-T1 GET /api/health returns 200 {status:\"ok\"}", async () => {
    const response = await callRoute(GET, {
      method: "GET",
      url: "http://localhost:3000/api/health",
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "ok" });
  });
});
