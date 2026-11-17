import type { CreateCaseInput, UpdateCaseInput } from "@/shared/schemas";

/**
 * Build CreateCase JSON from validated schema data — never spread form state
 * (blocks accidental status / ownerId / assignedToId).
 */
export function buildCreatePayload(data: CreateCaseInput): CreateCaseInput {
  return {
    fullName: data.fullName,
    dateOfBirth: data.dateOfBirth,
    phone: data.phone,
    address: {
      line1: data.address.line1,
      city: data.address.city,
      country: data.address.country,
    },
    nationalId: data.nationalId,
    reason: data.reason,
  };
}

/**
 * Build UpdateCase JSON field-by-field. Omits empty nationalId (masked placeholder).
 */
export function buildUpdatePayload(data: {
  fullName: string;
  dateOfBirth: string;
  phone: string;
  address: { line1: string; city: string; country: string };
  nationalId: string;
  reason: string;
}): UpdateCaseInput {
  const payload: UpdateCaseInput = {
    fullName: data.fullName,
    dateOfBirth: data.dateOfBirth,
    phone: data.phone,
    address: {
      line1: data.address.line1,
      city: data.address.city,
      country: data.address.country,
    },
    reason: data.reason,
  };
  const nationalId = data.nationalId.trim();
  if (nationalId.length > 0) {
    payload.nationalId = nationalId;
  }
  return payload;
}
