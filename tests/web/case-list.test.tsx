import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __setQueryClientForTests,
  createAppQueryClient,
} from "@/client/api";
import { CaseList } from "@/components/cases/CaseList";
import { mockCustomerCasePage } from "@/mocks/fixtures";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderList() {
  const client = createAppQueryClient();
  __setQueryClientForTests(client);
  return render(
    <QueryClientProvider client={client}>
      <CaseList />
    </QueryClientProvider>,
  );
}

describe("H7 case list", () => {
  beforeEach(() => {
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H7-T1 list renders masked IDs only; pagination works", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const u = new URL(url, "http://localhost");
      const page = Number(u.searchParams.get("page") ?? "1");
      const size = Number(u.searchParams.get("size") ?? "10");
      return jsonResponse(200, mockCustomerCasePage(page, size));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderList();

    expect(await screen.findByTestId("case-list")).toBeInTheDocument();
    const ids = screen.getAllByTestId("list-national-id");
    expect(ids.length).toBeGreaterThan(0);
    for (const el of ids) {
      expect(el.textContent).toMatch(/^•••• \d{4}$/);
      expect(el.textContent).not.toMatch(/[A-Z0-9-]{6,}/);
    }

    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalled();
    const secondCallUrl = String(fetchMock.mock.calls.at(-1)?.[0]);
    expect(secondCallUrl).toMatch(/page=2/);
  });
});
