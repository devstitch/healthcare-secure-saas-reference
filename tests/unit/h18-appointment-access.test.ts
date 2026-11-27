import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    appointment: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock("@/server/audit/phi-read", () => ({
  auditList: vi.fn(async () => undefined),
  withAuditedPhiRead: vi.fn(async (_audit: unknown, run: () => Promise<unknown>) => run()),
}));

describe("H18 appointment access", () => {
  it("H18-T3 (HC-03) PT-A loading PT-B appointment → NotFoundError", async () => {
    const { prisma } = await import("@/server/db/prisma");
    const { getAppointment } = await import("@/server/services/appointments.service");
    const { NotFoundError } = await import("@/server/http/errors");

    vi.mocked(prisma.appointment.findUnique).mockResolvedValue({
      id: "appt-b",
      scheduledAt: new Date(),
      durationMin: 30,
      visitType: "FOLLOW_UP",
      status: "SCHEDULED",
      version: 1,
      clinicianId: "cl-1",
      patientId: "pt-b",
      patient: {
        id: "pt-b",
        mrn: "MRN-TEST-000002",
        legalName: "Patient B",
        userId: "user-b",
      },
    } as never);

    const patientA = {
      id: "user-a",
      email: "patient.a@example.test",
      displayName: "Patient A",
      role: "PATIENT" as const,
      isActive: true,
    };

    await expect(
      getAppointment(patientA, "appt-b", { requestId: "t" }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
