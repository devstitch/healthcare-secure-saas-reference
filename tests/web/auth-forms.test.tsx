import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { toast as sonnerToast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoginForm } from "@/components/auth/LoginForm";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { REGISTER_SUCCESS_MESSAGE, RegisterForm } from "@/components/auth/RegisterForm";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { Toaster } from "@/components/ui/sonner";
import {
  __setQueryClientForTests,
  createAppQueryClient,
  getQueryClient,
} from "@/client/api";

function renderWithToaster(ui: ReactElement) {
  return render(
    <>
      {ui}
      <Toaster />
    </>,
  );
}

const push = vi.fn();
const replace = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh, replace, prefetch: vi.fn() }),
}));

function jsonResponse(status: number, body: unknown, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function fillAuthForm(
  user: ReturnType<typeof userEvent.setup>,
  email: string,
  password: string,
) {
  await user.type(screen.getByRole("textbox", { name: "Email" }), email);
  await user.type(screen.getByLabelText("Password"), password);
}

describe("H4 auth forms", () => {
  beforeEach(() => {
    push.mockReset();
    replace.mockReset();
    refresh.mockReset();
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    sonnerToast.dismiss();
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H4-T1 register shows the same message for new and existing emails (two MSW scenarios)", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async () => jsonResponse(201, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const { unmount } = renderWithToaster(<RegisterForm />);
    await fillAuthForm(user, "new@example.test", "password12345");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText(REGISTER_SUCCESS_MESSAGE)).toBeInTheDocument();
    sonnerToast.dismiss();
    unmount();
    cleanup();

    // Existing-email scenario: API may fail; UI still shows the same generic message.
    fetchMock.mockImplementationOnce(async () =>
      jsonResponse(409, {
        error: { code: "CONFLICT", message: "email already exists", requestId: "c" },
      }),
    );
    renderWithToaster(<RegisterForm />);
    await fillAuthForm(user, "existing@example.test", "password12345");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText(REGISTER_SUCCESS_MESSAGE)).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/already exists/i)).not.toBeInTheDocument();
  });

  it("H4-T2 login with wrong password shows the generic message only", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(401, {
          error: {
            code: "UNAUTHENTICATED",
            message: "nope user missing",
            requestId: "x",
          },
        }),
      ),
    );

    renderWithToaster(<LoginForm />);
    await fillAuthForm(user, "a@example.test", "password12345");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Invalid email or password")).toBeInTheDocument();
    expect(screen.queryByText(/nope user missing/i)).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalledWith("/login?expired=1");
  });

  it("H4-T3 429 shows retry message with minutes from Retry-After", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          429,
          { error: { code: "RATE_LIMITED", message: "Too many", requestId: "r" } },
          { "Retry-After": "120" },
        ),
      ),
    );

    renderWithToaster(<LoginForm />);
    await fillAuthForm(user, "a@example.test", "password12345");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText("Too many attempts, try again in 2 minutes"),
    ).toBeInTheDocument();
  });

  it("H4-T4 password shorter than 12 shows a client hint and does not call the API", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    renderWithToaster(<LoginForm />);
    await fillAuthForm(user, "a@example.test", "short");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText(/at least 12 characters/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("H4-T6 successful login opens the home for that role", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/api/auth/login")) return jsonResponse(200, { ok: true });
        if (url.includes("/api/me")) {
          return jsonResponse(200, {
            id: "u1",
            email: "team.t1@example.test",
            displayName: "Clinician One",
            role: "CLINICIAN",
          });
        }
        return jsonResponse(500, { error: { code: "INTERNAL", message: "nope", requestId: "r" } });
      }),
    );

    renderWithToaster(<LoginForm />);
    await fillAuthForm(user, "team.t1@example.test", "password12345");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/care");
    });
    expect(replace).not.toHaveBeenCalledWith("/login");
  });

  it("FH-17 login with MFA_REQUIRED routes to /mfa", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/api/auth/login")) return jsonResponse(200, { ok: true });
        if (url.includes("/api/me")) {
          return jsonResponse(403, {
            error: { code: "MFA_REQUIRED", message: "MFA required", requestId: "r" },
          });
        }
        return jsonResponse(500, { error: { code: "INTERNAL", message: "nope", requestId: "r" } });
      }),
    );

    renderWithToaster(<LoginForm />);
    await fillAuthForm(user, "cl-1@example.test", "password12345");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/mfa");
    });
  });

  it("H4-T5 after logout, cached case data is gone (query cache empty) and route is /login", async () => {
    const user = userEvent.setup();
    getQueryClient().setQueryData(["cases"], [{ id: "c1" }]);
    expect(getQueryClient().getQueryData(["cases"])).toBeTruthy();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/api/me")) {
          return jsonResponse(200, {
            id: "u1",
            email: "a@example.test",
            displayName: "Patient A",
            role: "PATIENT",
          });
        }
        return new Response(null, { status: 204 });
      }),
    );

    render(
      <SessionProvider>
        <LogoutButton />
      </SessionProvider>,
    );
    expect(await screen.findByRole("button", { name: "Sign out" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(getQueryClient().getQueryCache().getAll()).toHaveLength(0);
      expect(replace).toHaveBeenCalledWith("/login");
    });
  });
});
