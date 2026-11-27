import type {
  AppointmentListQueryInput,
  AppointmentTransitionInput,
  ClinicalPayloadInput,
  CreateAppointmentInput,
  AmendIntakeInput,
  AmendNoteInput,
  CreateIntakeInput,
  CreateNoteInput,
  CreatePatientInput,
  PatientSearchInput,
  RevealInsuranceInput,
  UpdateAppointmentInput,
  UpdatePatientFrontDeskInput,
  UpdatePatientSelfInput,
} from "@/shared/schemas";
import { apiRequest } from "./client";

export type PatientAddress = {
  line1: string;
  city: string;
  country: string;
};

export type PatientSelfView = {
  id: string;
  mrn: string;
  legalName: string;
  dateOfBirth: string;
  phone: string | null;
  email: string | null;
  address: PatientAddress | null;
  insuranceMemberIdLast4: string | null;
  status: string;
  version: number;
};

export type AppointmentView = {
  id: string;
  scheduledAt: string;
  status: string;
  clinicianId: string;
  version: number;
  durationMin?: number;
  visitType?: string;
  patient: { id: string; mrn: string; legalName: string };
};

export type PaginatedAppointments = {
  items: AppointmentView[];
  page: number;
  size: number;
  total: number;
};

function qs(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export function getMyPatient() {
  return apiRequest<PatientSelfView>("/api/me/patient");
}

export function updateMyPatient(patientId: string, input: UpdatePatientSelfInput) {
  return apiRequest<PatientSelfView>(`/api/patients/${patientId}`, {
    method: "PATCH",
    json: input,
  });
}

export function listMyAppointments(
  query: Partial<AppointmentListQueryInput> = { page: 1, size: 20 },
) {
  return apiRequest<PaginatedAppointments>(
    `/api/appointments${qs({
      page: query.page,
      size: query.size,
      from: query.from,
      to: query.to,
      status: query.status,
      date: query.date,
      clinicianId: query.clinicianId,
    })}`,
  );
}

export function requestAppointment(input: CreateAppointmentInput) {
  return apiRequest<AppointmentView>("/api/appointments", {
    method: "POST",
    json: input,
  });
}

/** Front desk create (same endpoint; status becomes SCHEDULED). */
export function createAppointment(input: CreateAppointmentInput) {
  return requestAppointment(input);
}

export function updateAppointment(id: string, input: UpdateAppointmentInput) {
  return apiRequest<AppointmentView>(`/api/appointments/${id}`, {
    method: "PATCH",
    json: input,
  });
}

export function transitionAppointment(id: string, input: AppointmentTransitionInput) {
  return apiRequest<AppointmentView>(`/api/appointments/${id}/transitions`, {
    method: "POST",
    json: input,
  });
}

export function listAppointments(query: Partial<AppointmentListQueryInput> = { page: 1, size: 50 }) {
  return listMyAppointments(query);
}

/** Front desk may upload only ID / insurance cards (H22 / HC-06). */
export const FRONT_DESK_UPLOAD_CATEGORIES = [
  { value: "ID_CARD", label: "ID card" },
  { value: "INSURANCE_CARD", label: "Insurance card" },
] as const;

export type FrontDeskUploadCategory = (typeof FRONT_DESK_UPLOAD_CATEGORIES)[number]["value"];

export const FRONT_DESK_DOC_CATEGORIES = new Set<string>([
  "ID_CARD",
  "INSURANCE_CARD",
]);

export type PatientDocumentView = {
  id: string;
  category: string;
  mimeType: string;
  sizeBytes: number;
  scanStatus: string;
  sharedWithPatient: boolean;
  createdAt: string;
  /** When true (or scanStatus INFECTED), view/download stay disabled (H25). */
  integrityFailed?: boolean;
};

/** Categories a patient may upload (H20) — UI-enforced; API still authorizes. */
export const PATIENT_UPLOAD_CATEGORIES = [
  { value: "ID_CARD", label: "ID card" },
  { value: "INSURANCE_CARD", label: "Insurance card" },
  { value: "OTHER_CLINICAL", label: "Other clinical" },
] as const;

export type PatientUploadCategory = (typeof PATIENT_UPLOAD_CATEGORIES)[number]["value"];

export type SignedDocumentUrl = {
  url: string;
  expiresInSeconds: number;
};

export type AccessReportRow = {
  actorRole: string;
  actorDisplayName: string;
  action: string;
  at: string;
};

export function listPatientDocuments(patientId: string) {
  return apiRequest<PatientDocumentView[]>(`/api/patients/${patientId}/documents`);
}

export function uploadPatientDocument(
  patientId: string,
  category: PatientUploadCategory | FrontDeskUploadCategory,
  file: File,
) {
  const body = new FormData();
  body.append("file", file);
  body.append("category", category);
  return apiRequest<PatientDocumentView>(`/api/patients/${patientId}/documents`, {
    method: "POST",
    body,
  });
}

export function getDocumentViewUrl(documentId: string) {
  return apiRequest<SignedDocumentUrl>(`/api/documents/${documentId}/view-url`);
}

export function getClinicalDocumentDownloadUrl(documentId: string) {
  return apiRequest<SignedDocumentUrl>(`/api/documents/${documentId}/download-url`);
}

export function shareDocumentWithPatient(documentId: string) {
  return apiRequest<{ id: string; sharedWithPatient: boolean }>(
    `/api/documents/${documentId}/share`,
    { method: "POST" },
  );
}

export function unshareDocumentWithPatient(documentId: string) {
  return apiRequest<{ id: string; sharedWithPatient: boolean }>(
    `/api/documents/${documentId}/unshare`,
    { method: "POST" },
  );
}

export function getMyAccessReport() {
  return apiRequest<AccessReportRow[]>("/api/me/access-report");
}

export type EmergencyContact = {
  name: string;
  phone: string;
};

export type FrontDeskPatientView = {
  id: string;
  mrn: string;
  legalName: string;
  dateOfBirth: string;
  phone: string | null;
  email: string | null;
  address: PatientAddress | null;
  insuranceMemberIdLast4: string | null;
  emergencyContact: EmergencyContact | null;
  status: string;
  version: number;
};

export type PatientSearchHit = {
  id: string;
  legalName: string;
  mrn: string;
  dateOfBirth?: string;
};

export type RevealInsuranceResult = {
  insuranceMemberId: string;
  last4: string | null;
};

export function searchPatients(input: PatientSearchInput) {
  return apiRequest<PatientSearchHit[]>("/api/patients/search", {
    method: "POST",
    json: input,
  });
}

export function createPatient(input: CreatePatientInput) {
  return apiRequest<FrontDeskPatientView>("/api/patients", {
    method: "POST",
    json: input,
  });
}

export function getPatient(id: string) {
  return apiRequest<FrontDeskPatientView>(`/api/patients/${id}`);
}

export function updatePatientFrontDesk(id: string, input: UpdatePatientFrontDeskInput) {
  return apiRequest<FrontDeskPatientView>(`/api/patients/${id}`, {
    method: "PATCH",
    json: input,
  });
}

export function revealInsurance(id: string, input: RevealInsuranceInput) {
  return apiRequest<RevealInsuranceResult>(`/api/patients/${id}/reveal-insurance`, {
    method: "POST",
    json: input,
  });
}

/** UI-side allowedActions for patient appointments (API DTO may omit them). */
export function appointmentAllowedActions(status: string): string[] {
  if (status === "REQUESTED" || status === "SCHEDULED") return ["cancel"];
  return [];
}

export const VISIT_TYPE_OPTIONS = [
  { value: "NEW_PATIENT", label: "New patient visit" },
  { value: "FOLLOW_UP", label: "Follow-up" },
  { value: "ANNUAL_CHECK", label: "Annual check" },
  { value: "CONSULTATION", label: "Consultation" },
] as const;

export type PatientIntakeView = {
  id: string;
  status: string;
  versionNo: number;
  submittedAt: string | null;
  clinical: ClinicalPayloadInput;
};

export type IntakeSubmitResult = {
  id: string;
  status: string;
  contentHash: string;
};

export function createIntake(input: CreateIntakeInput) {
  return apiRequest<PatientIntakeView>("/api/intakes", {
    method: "POST",
    json: input,
  });
}

export function getIntake(id: string) {
  return apiRequest<PatientIntakeView>(`/api/intakes/${id}`);
}

export function updateIntake(id: string, clinical: ClinicalPayloadInput) {
  return apiRequest<PatientIntakeView>(`/api/intakes/${id}`, {
    method: "PATCH",
    json: { clinical },
  });
}

export function submitIntake(id: string) {
  return apiRequest<IntakeSubmitResult>(`/api/intakes/${id}/submit`, {
    method: "POST",
  });
}

export function reviewIntake(id: string) {
  return apiRequest<{ id: string; status: string }>(`/api/intakes/${id}/review`, {
    method: "POST",
  });
}

export function amendIntake(id: string, input: AmendIntakeInput) {
  return apiRequest<{ id: string; versionNo: number; supersedesId: string; contentHash: string }>(
    `/api/intakes/${id}/amend`,
    { method: "POST", json: input },
  );
}

export function createClinicalNote(patientId: string, input: CreateNoteInput) {
  return apiRequest<{ id: string; createdAt: string }>(`/api/patients/${patientId}/notes`, {
    method: "POST",
    json: input,
  });
}

export function amendClinicalNote(noteId: string, input: AmendNoteInput) {
  return apiRequest<{ id: string; amendsId: string; createdAt: string }>(
    `/api/notes/${noteId}/amend`,
    { method: "POST", json: input },
  );
}

export type AiSummaryDraft = {
  id: string;
  status: string;
  summary: string;
};

export function requestAiSummary(intakeId: string) {
  return apiRequest<AiSummaryDraft>(`/api/intakes/${intakeId}/ai-summary`, {
    method: "POST",
  });
}

export function decideAiSummary(summaryId: string, decision: "accept" | "reject") {
  return apiRequest<{ id: string; status: string }>(`/api/ai-summaries/${summaryId}/decision`, {
    method: "POST",
    json: { decision },
  });
}

export type EmergencyAccessGrantResult = {
  id: string;
  patientId: string;
  expiresAt: string;
};

export function requestEmergencyAccess(input: { mrn: string; reason: string }) {
  return apiRequest<EmergencyAccessGrantResult>("/api/emergency-access", {
    method: "POST",
    json: input,
  });
}

/** Privacy officer — audit explorer row (no clinical content). */
export type PrivacyAuditEvent = {
  id: string;
  at: string;
  actorId: string | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  patientId: string | null;
  outcome: string;
  emergency: boolean;
  sections: string[] | null;
  fieldNames: string[] | null;
  reason: string | null;
};

export type PrivacyAuditPage = {
  items: PrivacyAuditEvent[];
  page: number;
  size: number;
  total: number;
};

export type PrivacyAuditQuery = {
  page?: number;
  size?: number;
  patientId?: string;
  actorId?: string;
  action?: string;
  emergency?: "true" | "false";
  outcome?: "ALLOW" | "DENY";
  from?: string;
  to?: string;
};

export function listPrivacyAudit(query: PrivacyAuditQuery = { page: 1, size: 20 }) {
  return apiRequest<PrivacyAuditPage>(
    `/api/privacy/audit${qs({
      page: query.page,
      size: query.size,
      patientId: query.patientId,
      actorId: query.actorId,
      action: query.action,
      emergency: query.emergency,
      outcome: query.outcome,
      from: query.from,
      to: query.to,
    })}`,
  );
}

export type AuditChainStatus = {
  ok: boolean;
  /** Last verified audit event id (or null). */
  verifiedUpTo: string | null;
  at: string | null;
};

export function verifyPrivacyAuditChain() {
  return apiRequest<AuditChainStatus>("/api/privacy/audit/verify");
}

export type PrivacyAccessReportRow = {
  actorRole: string;
  actorDisplayName: string;
  action: string;
  at: string;
  emergency: boolean;
  outcome: string;
};

export function getPrivacyAccessReport(patientId: string) {
  return apiRequest<PrivacyAccessReportRow[]>(
    `/api/privacy/patients/${patientId}/access-report`,
  );
}

/** CSV download URL — fetch with credentials; audited server-side. */
export function privacyAccessReportCsvUrl(patientId: string): string {
  return `/api/privacy/patients/${patientId}/access-report?format=csv`;
}

export type EmergencyQueueItem = {
  id: string;
  actorDisplayName: string;
  actorRole: string;
  patient: { id: string; mrn: string; legalName: string };
  reason: string;
  expiresAt: string;
  createdAt: string;
  reviewStatus: string;
};

export function listEmergencyQueue() {
  return apiRequest<EmergencyQueueItem[]>("/api/privacy/emergency-access");
}

export type EmergencyReviewOutcome = "APPROPRIATE" | "INAPPROPRIATE" | "NEEDS_FOLLOW_UP";

export function reviewEmergencyAccess(
  id: string,
  input: { outcome: EmergencyReviewOutcome; notes?: string },
) {
  return apiRequest<{ id: string; reviewStatus: string }>(
    `/api/privacy/emergency-access/${id}/review`,
    { method: "POST", json: input },
  );
}
