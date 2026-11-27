import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChartIntakePanel, type ChartIntakeVersion } from "@/components/care/ChartIntakePanel";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));

const clinical = {
  reasonForVisit: "synthetic visit",
  symptoms: [],
  medications: [],
  allergies: [],
  history: "synthetic history",
};

function intake(over: Partial<ChartIntakeVersion>): ChartIntakeVersion {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    versionNo: 1,
    status: "SUBMITTED",
    supersedesId: null,
    submittedAt: "2026-11-01T10:00:00.000Z",
    clinical,
    ...over,
  } as ChartIntakeVersion;
}

afterEach(cleanup);

/**
 * A patient can have several intakes (one per appointment), each at version 1. The panel must
 * show the newest one, not whichever happens to sort first, and never diff unrelated intakes.
 */
describe("H24 chart intake panel picks the latest intake", () => {
  it("H24-T6 newest of several version-1 intakes is shown, whatever the input order", () => {
    const older = intake({ id: "00000000-0000-4000-8000-0000000000a1", status: "REVIEWED" });
    const newer = intake({
      id: "00000000-0000-4000-8000-0000000000b2",
      status: "SUBMITTED",
      submittedAt: "2026-11-20T10:00:00.000Z",
    });
    for (const intakes of [
      [older, newer],
      [newer, older],
    ]) {
      render(<ChartIntakePanel intakes={intakes} />);
      expect(screen.getByTestId("intake-latest-meta")).toHaveTextContent("SUBMITTED");
      expect(screen.getByTestId("intake-mark-reviewed")).toBeInTheDocument();
      cleanup();
    }
  });

  it("H24-T7 once the newest is reviewed, Mark reviewed is gone even if an older one is SUBMITTED", () => {
    const olderSubmitted = intake({ id: "00000000-0000-4000-8000-0000000000a1" });
    const newerReviewed = intake({
      id: "00000000-0000-4000-8000-0000000000b2",
      status: "REVIEWED",
      submittedAt: "2026-11-20T10:00:00.000Z",
    });
    render(<ChartIntakePanel intakes={[newerReviewed, olderSubmitted]} />);
    expect(screen.getByTestId("intake-latest-meta")).toHaveTextContent("REVIEWED");
    expect(screen.queryByTestId("intake-mark-reviewed")).toBeNull();
  });

  it("H24-T8 diff is offered only against the version the latest one amends", () => {
    const a = intake({ id: "00000000-0000-4000-8000-0000000000a1", status: "REVIEWED" });
    const b = intake({
      id: "00000000-0000-4000-8000-0000000000b2",
      submittedAt: "2026-11-20T10:00:00.000Z",
    });
    render(<ChartIntakePanel intakes={[a, b]} />);
    expect(screen.queryByTestId("intake-toggle-diff")).toBeNull();
    cleanup();

    const amended = intake({
      id: "00000000-0000-4000-8000-0000000000c3",
      versionNo: 2,
      status: "AMENDED",
      supersedesId: a.id,
      submittedAt: "2026-11-21T10:00:00.000Z",
    });
    render(<ChartIntakePanel intakes={[a, b, amended]} />);
    expect(screen.getByTestId("intake-toggle-diff")).toHaveTextContent("v1→v2");
  });
});
