import type { StepUpInput } from "@/shared/schemas";
import { apiRequest } from "./client";

export type MfaEnrollResponse = {
  otpauthUri: string;
  recoveryCodes: string[];
};

export function enrollMfa() {
  return apiRequest<MfaEnrollResponse>("/api/auth/mfa/enroll", { method: "POST" });
}

export function verifyMfaEnrollment(code: string) {
  return apiRequest<{ ok: true }>("/api/auth/mfa/verify", {
    method: "POST",
    json: { code },
  });
}

export function challengeMfa(code: string) {
  return apiRequest<{ ok: true }>("/api/auth/mfa/challenge", {
    method: "POST",
    json: { code },
  });
}

/** Local/demo only — completes MFA without a code (404 in production). */
export function skipMfa() {
  return apiRequest<{ ok: true }>("/api/auth/mfa/skip", { method: "POST" });
}

export function stepUp(input: StepUpInput) {
  return apiRequest<{ ok: true }>("/api/auth/step-up", {
    method: "POST",
    json: input,
  });
}
