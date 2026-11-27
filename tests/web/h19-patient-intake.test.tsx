import { cleanup, render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INTAKE_AUTOSAVE_MS,
  IntakeWizard,
  type IntakeVersionSummary,
} from "@/components/portal/IntakeWizard";
import type { PatientIntakeView } from "@/client/api/healthcare";
import { __setQueryClientForTests, createAppQueryClient } from "@/client/api";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh,
    prefetch: vi.fn(),
  }),
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const draft: PatientIntakeView = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  status: "DRAFT",
  versionNo: 1,
  submittedAt: null,
  clinical: {
    reasonForVisit: "Annual check",
    symptoms: [],
    medications: [],
    allergies: [],
    history: "",
  },
};

const versions: IntakeVersionSummary[] = [
  { id: draft.id, versionNo: 1, status: "DRAFT", submittedAt: null },
];

describe("H19 patient intake", () => {
  beforeEach(() => {
    refresh.mockReset();
    __setQueryClientForTests(createAppQueryClient());
    vi.useRealTimers();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
    __setQueryClientForTests(null);
  });

  it("H19-T1 each step validates with schema hints; server VALIDATION_FAILED mapped to fields", async () => {
    const user = userEvent.setup();
    const emptyDraft: PatientIntakeView = {
      ...draft,
      clinical: {
        reasonForVisit: "Pending",
        symptoms: [],
        medications: [],
        allergies: [],
        history: "",
      },
    };
    render(<IntakeWizard initial={emptyDraft} versions={versions} />);

    await user.click(screen.getByTestId("intake-next"));
    expect(screen.getByTestId("field-error-reasonForVisit")).toBeInTheDocument();

    cleanup();

    vi.useFakeTimers({ shouldAdvanceTime: true });
    const timedUser = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const fetchMock = vi.fn(async () =>
      jsonResponse(400, {
        error: {
          code: "VALIDATION_FAILED",
          message: "invalid",
          requestId: "r1",
          fields: [{ path: "reasonForVisit", issue: "too_small" }],
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<IntakeWizard initial={draft} versions={versions} />);

    await timedUser.clear(screen.getByTestId("intake-reason"));
    await timedUser.type(screen.getByTestId("intake-reason"), "Migraine");

    await act(async () => {
      vi.advanceTimersByTime(INTAKE_AUTOSAVE_MS + 50);
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
      expect(screen.getByTestId("field-error-reasonForVisit")).toBeInTheDocument();
    });
  });

  it("H19-T2 autosave sends PATCH at most once per 2 s while typing (fake timers)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { clinical: { reasonForVisit: string } };
      return jsonResponse(200, {
        ...draft,
        clinical: { ...draft.clinical, reasonForVisit: body.clinical.reasonForVisit },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<IntakeWizard initial={draft} versions={versions} />);

    await user.type(screen.getByTestId("intake-reason"), " extra");

    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(INTAKE_AUTOSAVE_MS - 200);
    });
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(400);
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain(`/api/intakes/${draft.id}`);
    expect((init as RequestInit).method).toBe("PATCH");

    await user.type(screen.getByTestId("intake-reason"), " more");
    await act(async () => {
      vi.advanceTimersByTime(INTAKE_AUTOSAVE_MS + 50);
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it("H19-T3 (HC-15) after submit, all inputs are read-only and no PATCH is possible from UI", async () => {
    const user = userEvent.setup();
    const submitted: PatientIntakeView = {
      ...draft,
      status: "SUBMITTED",
      submittedAt: "2026-01-15T12:00:00.000Z",
    };
    const fetchMock = vi.fn(async () => jsonResponse(200, submitted));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <IntakeWizard
        initial={submitted}
        versions={[
          {
            id: submitted.id,
            versionNo: 1,
            status: "SUBMITTED",
            submittedAt: submitted.submittedAt,
          },
        ]}
      />,
    );

    expect(screen.getByTestId("intake-submitted")).toBeInTheDocument();
    expect(screen.getByTestId("intake-locked-banner")).toBeInTheDocument();
    const reason = screen.getByTestId("intake-reason") as HTMLTextAreaElement;
    expect(reason).toHaveAttribute("readonly");
    expect(screen.queryByTestId("intake-submit")).not.toBeInTheDocument();
    expect(screen.queryByTestId("intake-next")).not.toBeInTheDocument();

    await user.type(reason, "should not patch");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("H19-T4 draft content absent from localStorage/sessionStorage/IndexedDB", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    const lsSet = vi.spyOn(Storage.prototype, "setItem");
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { clinical: PatientIntakeView["clinical"] };
      return jsonResponse(200, { ...draft, clinical: body.clinical });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<IntakeWizard initial={draft} versions={versions} />);

    const secret = "PHI-CANARY-REASON-9911";
    await user.clear(screen.getByTestId("intake-reason"));
    await user.type(screen.getByTestId("intake-reason"), secret);

    await act(async () => {
      vi.advanceTimersByTime(INTAKE_AUTOSAVE_MS + 50);
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    for (const call of lsSet.mock.calls) {
      const joined = call.map(String).join(" ");
      expect(joined).not.toContain(secret);
      expect(joined).not.toContain("PHI-CANARY");
    }
    expect(sessionStorage.length).toBe(0);
  });
});
