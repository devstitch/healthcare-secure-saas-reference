import type { CaseView, MeResponse } from "@/client/api/endpoints";
import type { CustomerCaseView } from "@/shared/types/dto";

export const mockMeCustomer: MeResponse = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "customer.a@example.test",
  role: "PATIENT",
};

export const mockMeTeam: MeResponse = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "team.t1@example.test",
  role: "CLINICIAN",
};

export const mockMeAdmin: MeResponse = {
  id: "33333333-3333-4333-8333-333333333333",
  email: "admin.a@example.test",
  role: "ADMIN",
};

export type CustomerCaseFixture = CustomerCaseView & {
  statusHistory?: { status: string; at: string }[];
  infoRequestMessage?: string;
  /** Malformed / team-only field — customer UI must ignore. */
  internalNotes?: { id: string; body: string; createdAt: string }[];
};

export const mockCustomerCase: CustomerCaseFixture = {
  id: "4f1c0000-0000-4000-8000-000000000001",
  status: "DRAFT",
  fullName: "Aria Testperson",
  dateOfBirth: "1990-04-12",
  phone: "+14155550147",
  address: { line1: "1 Main St", city: "Springfield", country: "US" },
  nationalId: "•••• 4417",
  reason: "Onboarding",
  documents: [],
  allowedActions: ["update", "upload", "submit"],
  statusHistory: [{ status: "DRAFT", at: "2026-01-10T12:00:00.000Z" }],
};

export const mockCustomerCaseReadOnly: CustomerCaseFixture = {
  ...mockCustomerCase,
  id: "4f1c0000-0000-4000-8000-000000000002",
  status: "IN_REVIEW",
  allowedActions: [],
  statusHistory: [
    { status: "DRAFT", at: "2026-01-10T12:00:00.000Z" },
    { status: "SUBMITTED", at: "2026-01-11T09:00:00.000Z" },
    { status: "IN_REVIEW", at: "2026-01-12T10:00:00.000Z" },
  ],
};

export const mockCustomerCaseInfoRequested: CustomerCaseFixture = {
  ...mockCustomerCase,
  id: "4f1c0000-0000-4000-8000-000000000003",
  status: "INFO_REQUESTED",
  documents: [
    {
      id: "9b2e0000-0000-4000-8000-000000000009",
      name: "id-scan.pdf",
      sizeBytes: 182034,
      scanStatus: "CLEAN",
    },
  ],
  allowedActions: ["upload", "transition:IN_REVIEW"],
  infoRequestMessage: "Please upload a clearer ID scan.",
  statusHistory: [
    { status: "DRAFT", at: "2026-01-10T12:00:00.000Z" },
    { status: "SUBMITTED", at: "2026-01-11T09:00:00.000Z" },
    { status: "IN_REVIEW", at: "2026-01-12T10:00:00.000Z" },
    { status: "INFO_REQUESTED", at: "2026-01-13T11:00:00.000Z" },
  ],
  internalNotes: [
    {
      id: "note-secret",
      body: "INTERNAL: applicant looks risky — do not show to customer",
      createdAt: "2026-01-13T11:05:00.000Z",
    },
  ],
};

export const mockTeamCase: CaseView & {
  internalNotes?: { id: string; body: string; createdAt: string }[];
} = {
  id: "4f1c0000-0000-4000-8000-000000000001",
  status: "IN_REVIEW",
  fullName: "Aria Testperson",
  dateOfBirth: "1990-04-12",
  phone: "••• ••• •• 47",
  address: { city: "Springfield", country: "US" },
  nationalId: "•••• 4417",
  reason: "Onboarding",
  documents: [
    {
      id: "9b2e0000-0000-4000-8000-000000000009",
      name: "id-scan.pdf",
      sizeBytes: 182034,
      scanStatus: "CLEAN",
    },
  ],
  internalNotes: [
    {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      body: "Initial review started.",
      createdAt: "2026-01-12T10:30:00.000Z",
    },
  ],
  allowedActions: [
    "reveal",
    "transition:INFO_REQUESTED",
    "transition:APPROVED",
    "transition:REJECTED",
    "download",
  ],
};

export const mockTeamCaseNoReveal: typeof mockTeamCase = {
  ...mockTeamCase,
  id: "4f1c0000-0000-4000-8000-000000000099",
  allowedActions: ["transition:APPROVED", "transition:REJECTED", "download"],
};

export const mockAdminCase = {
  id: "4f1c0000-0000-4000-8000-000000000001",
  status: "SUBMITTED",
  fullName: "Aria Testperson",
  dateOfBirth: "1990",
  phone: "••• ••• •• 47",
  address: { city: "Springfield", country: "US" },
  nationalId: "•••• 4417",
  reason: "Onboarding",
  ownerId: mockMeCustomer.id,
  assignedToId: null as string | null,
  documents: mockTeamCase.documents,
  allowedActions: ["assign", "close"] as string[],
};

export const mockAdminUsers = [
  {
    id: mockMeAdmin.id,
    email: mockMeAdmin.email,
    role: "ADMIN" as const,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    lastLoginAt: "2026-01-15T08:00:00.000Z",
  },
  {
    id: mockMeTeam.id,
    email: mockMeTeam.email,
    role: "CLINICIAN" as const,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    lastLoginAt: null,
  },
  {
    id: "22222222-2222-4222-8222-222222222299",
    email: "team.inactive@example.test",
    role: "CLINICIAN" as const,
    isActive: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    lastLoginAt: null,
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

/** Paginated customer list fixture (2 pages at size 10). */
export function mockCustomerCasePage(page: number, size: number) {
  const all: CustomerCaseView[] = Array.from({ length: 12 }, (_, i) => ({
    ...mockCustomerCase,
    id: `4f1c0000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    fullName: `Customer Case ${i + 1}`,
    nationalId: `•••• ${String(4400 + i).slice(-4)}`,
  }));
  const start = (page - 1) * size;
  return {
    items: all.slice(start, start + size),
    page,
    size,
    total: all.length,
  };
}
