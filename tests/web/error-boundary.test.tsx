import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AppErrorFallback } from "@/components/errors/AppErrorFallback";

describe("H6 error boundary", () => {
  afterEach(() => {
    cleanup();
  });

  it("H6-T3 error boundary shows requestId and no stack trace", () => {
    const stack = "Error: boom\n    at secretFunction (src/leak.ts:1:1)";
    render(<AppErrorFallback requestId="req-abc-123" />);

    expect(screen.getByTestId("error-request-id")).toHaveTextContent("req-abc-123");
    expect(screen.getByRole("button", { name: "Copy request ID" })).toBeInTheDocument();
    expect(screen.queryByText(/secretFunction/i)).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain(stack);
    expect(document.body.textContent).not.toContain("at secretFunction");
  });
});
