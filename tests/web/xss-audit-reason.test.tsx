import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminAuditPanel } from "@/components/admin/AdminAuditPanel";
import type { AuditEventView } from "@/shared/types/dto";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("FH-21 AC-18 stored XSS on healthcare audit reason", () => {
  it("FH-21-T1 audit reason with script markup renders as text (AC-18)", () => {
    const xss = '<img src=x onerror=alert(1)><script>alert(1)</script>';
    const item: AuditEventView = {
      id: "00000000-0000-4000-8000-000000000099",
      at: new Date().toISOString(),
      actorId: "00000000-0000-4000-8000-000000000001",
      actorRole: "CLINICIAN",
      action: "EMERGENCY_ACCESS_STARTED",
      resourceType: "emergency_access",
      resourceId: "00000000-0000-4000-8000-000000000002",
      outcome: "ALLOW",
      reason: `${xss} emergency review needed for coverage gap`,
      requestId: "00000000-0000-4000-8000-000000000003",
    };

    const { container } = render(
      <AdminAuditPanel initialData={{ items: [item], page: 1, size: 6, total: 1 }} />,
    );

    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector('img[src="x"]')).toBeNull();
  });
});
