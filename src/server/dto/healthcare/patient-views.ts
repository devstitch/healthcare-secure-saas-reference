import "server-only";

type PatientRow = {
  id: string;
  mrn: string;
  legalName: string;
  dateOfBirth: Date;
  phone: string | null;
  email: string | null;
  address: unknown;
  insuranceMemberIdLast4: string | null;
  status: string;
  version: number;
};

export function toPatientSelfView(p: PatientRow) {
  return {
    id: p.id,
    mrn: p.mrn,
    legalName: p.legalName,
    dateOfBirth: p.dateOfBirth.toISOString().slice(0, 10),
    phone: p.phone,
    email: p.email,
    address: p.address,
    insuranceMemberIdLast4: p.insuranceMemberIdLast4,
    status: p.status,
    version: p.version,
  };
}

export function toFrontDeskPatientView(
  p: PatientRow & {
    emergencyContact?: { name: string; phone: string } | null;
  },
) {
  return {
    id: p.id,
    mrn: p.mrn,
    legalName: p.legalName,
    dateOfBirth: p.dateOfBirth.toISOString().slice(0, 10),
    phone: p.phone,
    email: p.email,
    address: p.address,
    insuranceMemberIdLast4: p.insuranceMemberIdLast4,
    emergencyContact: p.emergencyContact ?? null,
    status: p.status,
    version: p.version,
  };
}

export function toClinicianPatientView(p: PatientRow) {
  return {
    id: p.id,
    mrn: p.mrn,
    legalName: p.legalName,
    dateOfBirth: p.dateOfBirth.toISOString().slice(0, 10),
    phone: p.phone,
    email: p.email,
    address: p.address,
    insuranceMemberIdLast4: p.insuranceMemberIdLast4,
    status: p.status,
    version: p.version,
  };
}

/** Admin assignment ref — name + MRN only (HC-07); legalHold is access metadata, not clinical. */
export function toAdminPatientRef(
  p: Pick<PatientRow, "id" | "mrn" | "legalName"> & { legalHold?: boolean },
) {
  return {
    id: p.id,
    mrn: p.mrn,
    legalName: p.legalName,
    legalHold: Boolean(p.legalHold),
  };
}

/** Privacy officer audit lookup ref — name + MRN only (HC-07). */
export function toPrivacyPatientRef(p: Pick<PatientRow, "id" | "mrn" | "legalName">) {
  return {
    id: p.id,
    mrn: p.mrn,
    legalName: p.legalName,
  };
}
