import type { CaseView, MeResponse } from "@/client/api/endpoints";

export const mockMeCustomer: MeResponse = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "customer.a@example.test",
  role: "CUSTOMER",
};

export const mockMeTeam: MeResponse = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "team.t1@example.test",
  role: "TEAM",
};

export const mockTeamCase: CaseView = {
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
  allowedActions: [
    "reveal",
    "transition:INFO_REQUESTED",
    "transition:APPROVED",
    "transition:REJECTED",
    "download",
  ],
};
