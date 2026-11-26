import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppointmentCancelButton } from "@/components/portal/AppointmentCancelButton";
import { PatientProfileForm } from "@/components/portal/PatientProfileForm";
import type { PatientSelfView } from "@/client/api/healthcare";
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

const profile: PatientSelfView = {
  id: "11111111-1111-4111-8111-111111111101",
  mrn: "MRN-TEST-000001",
  legalName: "Patient A",
  dateOfBirth: "1990-01-15",
  phone: "+15555550100",
  email: "patient.a@example.test",
  address: { line1: "1 Test St", city: "Springfield", country: "US" },
  insuranceMemberIdLast4: "1234",
  status: "ACTIVE",
  version: 3,
};

describe("H18 patient portal", () => {
  beforeEach(() => {
    refresh.mockReset();
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H18-T1 profile edit form exposes only phone/email/address; payload contains only those + version", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(Object.keys(body).sort()).toEqual(["address", "email", "phone", "version"]);
      expect(body).not.toHaveProperty("legalName");
      expect(body).not.toHaveProperty("dateOfBirth");
      expect(body).not.toHaveProperty("insuranceMemberId");
      expect(body).not.toHaveProperty("mrn");
      return jsonResponse(200, { ...profile, version: 4, phone: body.phone });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<PatientProfileForm initial={profile} />);

    expect(screen.getByTestId("patient-profile-form")).toBeInTheDocument();
    expect(screen.getByTestId("profile-phone")).toBeInTheDocument();
    expect(screen.getByTestId("profile-email")).toBeInTheDocument();
    expect(screen.getByTestId("profile-line1")).toBeInTheDocument();
    expect(screen.queryByLabelText(/legal name/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/date of birth/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/insurance/i)).not.toBeInTheDocument();

    await user.clear(screen.getByTestId("profile-phone"));
    await user.type(screen.getByTestId("profile-phone"), "+15555550999");
    await user.click(screen.getByTestId("profile-save"));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    const [, init] = fetchMock.mock.calls[0]!;
    const payload = JSON.parse(String((init as RequestInit).body));
    expect(payload).toEqual({
      version: 3,
      phone: "+15555550999",
      email: profile.email,
      address: profile.address,
    });
  });

  it("H18-T2 409 on stale version shows conflict message and reload", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(409, {
          error: { code: "CONFLICT", message: "stale_version", requestId: "r" },
        }),
      ),
    );

    render(<PatientProfileForm initial={profile} />);
    await user.click(screen.getByTestId("profile-save"));

    expect(await screen.findByTestId("profile-error")).toHaveTextContent(/updated elsewhere|reload/i);
    expect(screen.getByTestId("profile-reload")).toBeInTheDocument();
  });

  it("H18-T4 cancel requires confirmation; disabled after submission (no double submit)", async () => {
    const user = userEvent.setup();
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        await new Promise((r) => setTimeout(r, 30));
        return jsonResponse(200, {
          id: "appt-1",
          scheduledAt: new Date().toISOString(),
          status: "CANCELLED",
          clinicianId: "c1",
          version: 2,
          patient: { id: "p1", mrn: "MRN-TEST-000001", legalName: "Patient A" },
        });
      }),
    );

    render(<AppointmentCancelButton appointmentId="appt-1" />);
    await user.click(screen.getByTestId("appointment-cancel"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.click(screen.getByTestId("appointment-cancel-confirm"));
    expect(screen.getByTestId("appointment-cancel-confirm")).toBeDisabled();

    await waitFor(() => {
      expect(calls).toBe(1);
    });
    await waitFor(() => {
      expect(screen.getByTestId("appointment-cancel")).toBeDisabled();
      expect(screen.getByTestId("appointment-cancel")).toHaveTextContent(/cancelled/i);
    });
  });
});

describe("H18-T3 appointment ownership", () => {
  it("H18-T3 (HC-03) appointment detail route uses opaque id only (no name/mrn in path)", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const page = fs.readFileSync(
      path.join(process.cwd(), "src/app/(patient)/portal/appointments/[id]/page.tsx"),
      "utf8",
    );
    expect(page).toMatch(/getAppointmentForPage/);
    expect(page).not.toMatch(/searchParams/);
    expect(page).not.toMatch(/\?.*mrn|\?.*name|\?.*dob/i);
  });
});
