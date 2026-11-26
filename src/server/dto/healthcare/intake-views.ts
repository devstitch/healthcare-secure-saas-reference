import "server-only";

type IntakeRow = {
  id: string;
  status: string;
  submittedAt: Date | null;
  clinical?: unknown;
  versionNo?: number;
  contentHash?: string;
};

/** Front desk — status only (HC-05). */
export function toFrontDeskIntakeStatus(i: IntakeRow) {
  return {
    id: i.id,
    status: i.status,
    submittedAt: i.submittedAt?.toISOString() ?? null,
  };
}

export function toClinicianIntakeView(i: IntakeRow & { clinical: unknown; versionNo: number }) {
  return {
    id: i.id,
    status: i.status,
    submittedAt: i.submittedAt?.toISOString() ?? null,
    versionNo: i.versionNo,
    clinical: i.clinical,
  };
}

export function toPatientIntakeView(i: IntakeRow & { clinical: unknown; versionNo: number }) {
  return {
    id: i.id,
    status: i.status,
    submittedAt: i.submittedAt?.toISOString() ?? null,
    versionNo: i.versionNo,
    clinical: i.clinical,
  };
}
