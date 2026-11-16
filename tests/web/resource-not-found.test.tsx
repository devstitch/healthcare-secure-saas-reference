import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "@/client/api";
import { NOT_FOUND_MESSAGE } from "@/components/errors/NotFoundView";
import { ResourceNotFound } from "@/components/errors/ResourceNotFound";

describe("H6 resource not found (AC-01 UI)", () => {
  afterEach(() => {
    cleanup();
  });

  it("H6-T2 resource page receiving 404 and 403 renders identical NotFound output (AC-01 UI)", () => {
    const notFound = new ApiError(404, "NOT_FOUND", "Resource not found", "req-404");
    const forbidden = new ApiError(403, "FORBIDDEN", "Forbidden", "req-403");

    const a = render(<ResourceNotFound error={notFound} />);
    const html404 = a.container.innerHTML;
    expect(html404).toContain(NOT_FOUND_MESSAGE);
    expect(html404).not.toContain("Forbidden");
    expect(html404).not.toContain("Resource not found");
    a.unmount();

    const b = render(<ResourceNotFound error={forbidden} />);
    const html403 = b.container.innerHTML;
    expect(html403).toBe(html404);
  });
});
