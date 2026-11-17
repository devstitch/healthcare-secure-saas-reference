import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CaseForm } from "@/components/cases/CaseForm";
import { CaseEditClient } from "@/components/cases/CaseEditClient";
import { mockCustomerCase } from "@/mocks/fixtures";

const push = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh, replace: vi.fn(), prefetch: vi.fn() }),
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const VALID = {
  fullName: "Jordan Example",
  dateOfBirth: "1995-06-15",
  national: "4155552671",
  line1: "10 Oak Ave",
  city: "Oakland",
  country: "US",
  nationalId: "AB-1234-4417",
  reason: "Account opening review",
};

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Full name"), VALID.fullName);
  // date input: user.type can be flaky — set via clear + type
  const dob = screen.getByLabelText("Date of birth");
  await user.clear(dob);
  await user.type(dob, VALID.dateOfBirth);
  await user.type(screen.getByLabelText("Phone"), VALID.national);
  await user.type(screen.getByLabelText("Address line 1"), VALID.line1);
  await user.type(screen.getByLabelText("City"), VALID.city);
  const country = screen.getByLabelText("Country");
  await user.clear(country);
  await user.type(country, VALID.country);
  await user.type(screen.getByLabelText("National ID"), VALID.nationalId);
  await user.type(screen.getByLabelText("Reason"), VALID.reason);
}

describe("H7 case form", () => {
  beforeEach(() => {
    push.mockReset();
    refresh.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("H7-T2 invalid phone/DOB shows hints; valid form posts exactly the schema fields", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      async () =>
        jsonResponse(201, {
          ...mockCustomerCase,
          nationalId: "•••• 4417",
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<CaseForm mode="create" />);

    await user.type(screen.getByLabelText("Full name"), "Jo");
    await user.type(screen.getByLabelText("Phone"), "123");
    await user.type(screen.getByLabelText("Date of birth"), "2015-01-01");
    await user.type(screen.getByLabelText("Address line 1"), "1 St");
    await user.clear(screen.getByLabelText("Country"));
    await user.type(screen.getByLabelText("Country"), "US");
    await user.type(screen.getByLabelText("City"), "Town");
    await user.type(screen.getByLabelText("National ID"), "AB-99");
    await user.type(screen.getByLabelText("Reason"), "Why");
    await user.click(screen.getByRole("button", { name: "Create case" }));

    expect(await screen.findByText(/valid phone/i)).toBeInTheDocument();
    expect(screen.getByText(/YYYY-MM-DD, age 18\+/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    cleanup();
    render(<CaseForm mode="create" />);
    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create case" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.body).toBeTruthy();
    const body = JSON.parse(String(init!.body)) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(
      ["address", "dateOfBirth", "fullName", "nationalId", "phone", "reason"].sort(),
    );
    expect(body.phone).toBe("+14155552671");
    expect(body.nationalId).toBe("AB-1234-4417");
    expect(body).not.toHaveProperty("status");
    expect(body).not.toHaveProperty("ownerId");
    expect(body).not.toHaveProperty("assignedToId");
  });

  it("H7-T3 submitted payload never contains status/ownerId/assignedToId (MSW request assertion)", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      async () => jsonResponse(201, { ...mockCustomerCase, nationalId: "•••• 4417" }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<CaseForm mode="create" />);
    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create case" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const init = fetchMock.mock.calls[0]?.[1];
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body).not.toHaveProperty("status");
    expect(body).not.toHaveProperty("ownerId");
    expect(body).not.toHaveProperty("assignedToId");
    expect(body).not.toHaveProperty("role");
    expect(body).not.toHaveProperty("dial");
    expect(body).not.toHaveProperty("national");
  });

  it("H7-T4 server VALIDATION_FAILED for \"phone\" highlights the phone field without echoing values", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async () =>
      jsonResponse(400, {
        error: {
          code: "VALIDATION_FAILED",
          message: "Validation failed",
          requestId: "v1",
          fields: [{ path: "phone", issue: "invalid_format" }],
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<CaseForm mode="create" />);
    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create case" }));

    expect(await screen.findByText(/valid phone number/i)).toBeInTheDocument();
    expect(screen.queryByText(VALID.national)).not.toBeInTheDocument();
    expect(screen.queryByText(/\+14155552671/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Phone")).toHaveAttribute("aria-invalid", "true");
  });

  it("H7-T5 edit page for a case without \"update\" in allowedActions shows read-only view", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(200, {
          ...mockCustomerCase,
          status: "IN_REVIEW",
          allowedActions: [],
        }),
      ),
    );

    render(<CaseEditClient caseId={mockCustomerCase.id} />);

    expect(await screen.findByTestId("case-readonly")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
    expect(screen.getByText(/cannot be edited/i)).toBeInTheDocument();
  });

  it("H7-T6 full nationalId never present in the DOM after save (query DOM text)", async () => {
    const user = userEvent.setup();
    const fullId = "AB-1234-4417";
    const fetchMock = vi.fn(async () =>
      jsonResponse(201, {
        ...mockCustomerCase,
        nationalId: "•••• 4417",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { container } = render(<CaseForm mode="create" />);
    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create case" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await waitFor(() => {
      expect(screen.getByTestId("national-id-mask").textContent).toContain("•••• 4417");
    });
    expect(container.textContent).not.toContain(fullId);
    expect(screen.getByLabelText("National ID")).toHaveValue("");
  });
});
