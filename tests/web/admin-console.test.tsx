import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __setQueryClientForTests,
  createAppQueryClient,
} from "@/client/api";
import { AdminAuditPanel, buildAuditQuery } from "@/components/admin/AdminAuditPanel";
import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import { AssignCaseDialog } from "@/components/admin/AssignCaseDialog";
import { RequireRole } from "@/components/auth/RequireRole";
import { NOT_FOUND_MESSAGE } from "@/components/errors/NotFoundView";
import { SessionProvider } from "@/components/providers/SessionProvider";
import {
  mockAdminUsers,
  mockMeAdmin,
  mockMeCustomer,
  mockMeTeam,
} from "@/mocks/fixtures";

const replace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace,
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderAdmin(ui: React.ReactElement, me = mockMeAdmin) {
  const client = createAppQueryClient();
  __setQueryClientForTests(client);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/me")) return jsonResponse(200, me);
      if (url.includes("/api/admin/users") && (!init?.method || init.method === "GET")) {
        return jsonResponse(200, { items: mockAdminUsers });
      }
      if (url.includes("/api/admin/users/") && init?.method === "PATCH") {
        const id = url.split("/").pop()!;
        const body = JSON.parse(String(init.body)) as { isActive?: boolean; role?: string };
        const base = mockAdminUsers.find((u) => u.id === id) ?? mockAdminUsers[1]!;
        return jsonResponse(200, { ...base, ...body });
      }
      if (url.includes("/api/admin/audit")) {
        const u = new URL(url, "http://localhost");
        const page = Number(u.searchParams.get("page") ?? "1");
        const size = Number(u.searchParams.get("size") ?? "20");
        const items = Array.from({ length: page === 1 ? size : 5 }, (_, i) => ({
          id: `a-${page}-${i}`,
          at: "2026-01-10T10:00:00.000Z",
          actorId: mockMeTeam.id,
          actorRole: "ADMIN",
          action:
            i === 0 && page === 1
              ? "ACCESS_DENIED"
              : i === 1 && page === 1
                ? "BREAK_GLASS_STARTED"
                : "CASE_UPDATED",
          resourceType: "case",
          resourceId: "4f1c0000-0000-4000-8000-000000000001",
          outcome: i === 0 && page === 1 ? "DENY" : "ALLOW",
          reason: "test",
          requestId: `r-${i}`,
        }));
        return jsonResponse(200, { items, page, size, total: 25 });
      }
      return jsonResponse(404, {
        error: { code: "NOT_FOUND", message: "no", requestId: "x" },
      });
    }),
  );

  return render(
    <QueryClientProvider client={client}>
      <SessionProvider>{ui}</SessionProvider>
    </QueryClientProvider>,
  );
}

describe("H13 admin console", () => {
  beforeEach(() => {
    replace.mockReset();
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H13-T1 own row role/deactivate controls disabled (AC-09 UI)", async () => {
    renderAdmin(<AdminUsersPanel />);
    expect(await screen.findByTestId("admin-users-panel")).toBeInTheDocument();
    const selfRow = screen.getByTestId("user-row-self");
    // Own role is read-only text — no select so the admin cannot reassign themselves.
    const selfRole = within(selfRow).getByTestId("role-select-self");
    expect(selfRole.tagName).not.toBe("SELECT");
    expect(within(selfRow).queryByRole("combobox")).not.toBeInTheDocument();
    expect(within(selfRow).getByTestId("deactivate-self")).toBeDisabled();
  });

  it("H13-T2 deactivate requires confirmation and refreshes the list", async () => {
    const user = userEvent.setup();
    renderAdmin(<AdminUsersPanel />);
    await screen.findByTestId("admin-users-panel");

    const teamRow = screen.getAllByTestId("user-row").find((row) =>
      within(row).queryByText(mockMeTeam.email),
    )!;
    await user.click(within(teamRow).getByTestId("deactivate-user"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirm deactivate" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    // List refresh happened (GET users again after PATCH)
    const fetchMock = globalThis.fetch as unknown as ReturnType<typeof vi.fn>;
    const userGets = fetchMock.mock.calls.filter(
      (c) => String(c[0]).includes("/api/admin/users") && !String(c[0]).match(/users\/[^/]+$/),
    );
    expect(userGets.length).toBeGreaterThanOrEqual(2);
  });

  it("H13-T3 assign dialog lists only active TEAM users from the API response", async () => {
    renderAdmin(
      <AssignCaseDialog
        open
        caseId="4f1c0000-0000-4000-8000-000000000001"
        onClose={() => undefined}
        onAssign={async () => undefined}
      />,
    );

    const select = await screen.findByTestId("assignee-select");
    const options = within(select).getAllByTestId("assignee-option");
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent(mockMeTeam.email);
    expect(screen.queryByText(mockMeCustomer.email)).not.toBeInTheDocument();
    expect(screen.queryByText("team.inactive@example.test")).not.toBeInTheDocument();
    expect(screen.queryByText(mockMeAdmin.email)).not.toBeInTheDocument();
  });

  it("H13-T4 audit filters build the correct query string; pagination works", async () => {
    const user = userEvent.setup();
    const q = buildAuditQuery(2, {
      action: "ACCESS_DENIED",
      actorId: mockMeTeam.id,
      resourceId: "4f1c0000-0000-4000-8000-000000000001",
      outcome: "DENY",
      from: "2026-01-01T00:00",
      to: "2026-01-31T23:59",
    });
    expect(q.page).toBe(2);
    expect(q.action).toBe("ACCESS_DENIED");
    expect(q.actorId).toBe(mockMeTeam.id);
    expect(q.outcome).toBe("DENY");
    expect(q.from).toMatch(/2026-01-01/);
    expect(q.to).toMatch(/2026-01-31/);

    renderAdmin(<AdminAuditPanel />);
    await screen.findByTestId("admin-audit-panel");

    await user.selectOptions(screen.getByTestId("filter-action"), "ACCESS_DENIED");
    await user.type(screen.getByTestId("filter-actor"), mockMeTeam.id);
    await user.click(screen.getByTestId("apply-filters"));

    await waitFor(() => {
      const fetchMock = globalThis.fetch as unknown as ReturnType<typeof vi.fn>;
      const auditCalls = fetchMock.mock.calls
        .map((c) => String(c[0]))
        .filter((u) => u.includes("/api/admin/audit"));
      expect(auditCalls.some((u) => u.includes("action=ACCESS_DENIED"))).toBe(true);
      expect(auditCalls.some((u) => u.includes(`actorId=${mockMeTeam.id}`))).toBe(true);
    });

    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(screen.getByTestId("audit-page")).toHaveTextContent("Page 2");
    });
    const fetchMock = globalThis.fetch as unknown as ReturnType<typeof vi.fn>;
    expect(
      fetchMock.mock.calls.some((c) => String(c[0]).includes("page=2")),
    ).toBe(true);
  });

  it("H13-T5 break-glass and denied rows have the highlight style and an accessible label", async () => {
    renderAdmin(<AdminAuditPanel />);
    await screen.findByTestId("admin-audit-panel");

    const rows = await screen.findAllByTestId("audit-row");
    const denied = rows.find((r) => r.getAttribute("data-highlighted") === "true" && r.getAttribute("aria-label") === "Access denied");
    const bg = rows.find((r) => r.getAttribute("aria-label") === "Break-glass started");
    expect(denied).toBeTruthy();
    expect(denied?.className).toMatch(/destructive/);
    expect(bg).toBeTruthy();
    expect(bg?.className).toMatch(/destructive/);
  });

  it("H13-T6 TEAM user visiting /admin → redirected; API 403 also handled (AC-07 UI)", async () => {
    // Wrong-role area → same Not Found as missing record (F-19)
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(200, mockMeTeam)),
    );
    const client = createAppQueryClient();
    __setQueryClientForTests(client);
    render(
      <QueryClientProvider client={client}>
        <SessionProvider>
          <RequireRole allowed={["ADMIN"]}>
            <h1>Admin</h1>
          </RequireRole>
        </SessionProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("heading", { name: NOT_FOUND_MESSAGE })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Admin" })).not.toBeInTheDocument();
    cleanup();

    // API 403 on admin data
    replace.mockReset();
    __setQueryClientForTests(createAppQueryClient());
    const client2 = createAppQueryClient();
    __setQueryClientForTests(client2);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/me")) return jsonResponse(200, mockMeAdmin);
        return jsonResponse(403, {
          error: { code: "FORBIDDEN", message: "Forbidden", requestId: "f" },
        });
      }),
    );
    render(
      <QueryClientProvider client={client2}>
        <SessionProvider>
          <AdminUsersPanel />
        </SessionProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText(NOT_FOUND_MESSAGE)).toBeInTheDocument();
  });
});
