import { PrismaClient } from "@prisma/client";
import { POST as stepUpPost } from "@/app/api/auth/step-up/route";
import { callRoute } from "./call-route";
import { ORIGIN, loginAs } from "./auth";

export async function loginSeed(
  email: string,
  password = process.env.SEED_PASSWORD ?? "Seed-local-test-12!",
) {
  return loginAs(email, password);
}

export async function withStepUp(cookie: string, password: string, totpOrPassword: string) {
  // Step-up accepts password (+ TOTP if enrolled). Seed users typically have no MFA.
  return callRoute(stepUpPost, {
    method: "POST",
    headers: { cookie, origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify({ password: totpOrPassword || password }),
  });
}

export async function seedPatientIds(prisma: PrismaClient) {
  const rows = await prisma.patient.findMany({
    where: { mrn: { in: ["MRN-TEST-000001", "MRN-TEST-000002", "MRN-CANARY-000001"] } },
  });
  const byMrn = Object.fromEntries(rows.map((r) => [r.mrn, r]));
  return {
    ptA: byMrn["MRN-TEST-000001"]!,
    ptB: byMrn["MRN-TEST-000002"]!,
    ptC: byMrn["MRN-CANARY-000001"]!,
  };
}
