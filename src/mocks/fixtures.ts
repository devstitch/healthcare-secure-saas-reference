import type { MeResponse } from "@/client/api/endpoints";

export const mockMeCustomer: MeResponse = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "customer.a@example.test",
  displayName: "Patient A",
  role: "PATIENT",
};

export const mockMeTeam: MeResponse = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "team.t1@example.test",
  displayName: "Clinician One",
  role: "CLINICIAN",
};

export const mockMeAdmin: MeResponse = {
  id: "33333333-3333-4333-8333-333333333333",
  email: "admin.a@example.test",
  displayName: "Admin X",
  role: "ADMIN",
};

/** Minimal document fixture for download-url MSW handler. */
export const mockTeamCase = {
  id: "4f1c0000-0000-4000-8000-000000000001",
  documents: [
    {
      id: "9b2e0000-0000-4000-8000-000000000009",
      name: "id-scan.pdf",
      sizeBytes: 182034,
      scanStatus: "CLEAN" as const,
    },
  ],
};

export const mockAdminUsers = [
  {
    id: mockMeAdmin.id,
    email: mockMeAdmin.email,
    role: "ADMIN" as const,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    lastLoginAt: "2026-01-15T08:00:00.000Z",
    mfaEnabled: true,
  },
  {
    id: mockMeTeam.id,
    email: mockMeTeam.email,
    role: "CLINICIAN" as const,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    lastLoginAt: null,
    mfaEnabled: true,
  },
  {
    id: "22222222-2222-4222-8222-222222222299",
    email: "team.inactive@example.test",
    role: "CLINICIAN" as const,
    isActive: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    lastLoginAt: null,
    mfaEnabled: false,
  },
  {
    id: mockMeCustomer.id,
    email: mockMeCustomer.email,
    role: "PATIENT" as const,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    lastLoginAt: null,
  },
];
