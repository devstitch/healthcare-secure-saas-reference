import type { AuditQueryInput, LoginInput, RegisterInput, UpdateUserInput } from "@/shared/schemas";
import type { AuditEventView, UserView } from "@/shared/types/dto";
import { apiRequest } from "./client";

export type MeResponse = {
  id: string;
  email: string;
  displayName: string;
  role: "PATIENT" | "FRONT_DESK" | "CLINICIAN" | "ADMIN" | "PRIVACY_OFFICER";
  idleTimeoutSeconds?: number;
  mfaCompleted?: boolean;
};

/** Map /api/me → client session (H16 chrome + H17 idle). */
export function sessionFromMe(me: MeResponse): {
  id: string;
  role: MeResponse["role"];
  displayName: string;
  email?: string;
  idleTimeoutSeconds?: number;
} {
  return {
    id: me.id,
    role: me.role,
    displayName: me.displayName || me.email.split("@")[0] || "User",
    email: me.email,
    idleTimeoutSeconds: me.idleTimeoutSeconds,
  };
}

export type Paginated<T> = {
  items: T[];
  page: number;
  size: number;
  total: number;
};

export type DownloadUrlResponse = {
  url: string;
  expiresInSeconds: number;
};

function qs(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

// —— Auth ——
export function register(input: RegisterInput) {
  return apiRequest<{ ok: true }>("/api/auth/register", {
    method: "POST",
    json: input,
    handleUnauthorized: false,
  });
}

export function login(input: LoginInput) {
  return apiRequest<{ ok: true }>("/api/auth/login", {
    method: "POST",
    json: input,
    handleUnauthorized: false,
  });
}

export function logout() {
  // Do not treat logout 401 as session-expiry redirect (already signing out).
  return apiRequest<void>("/api/auth/logout", {
    method: "POST",
    handleUnauthorized: false,
  });
}

export function getMe(options?: { handleUnauthorized?: boolean }) {
  return apiRequest<MeResponse>("/api/me", {
    handleUnauthorized: options?.handleUnauthorized ?? true,
  });
}

/** Healthcare + platform document download (not Week 1 cases). */
export function getDocumentDownloadUrl(documentId: string) {
  return apiRequest<DownloadUrlResponse>(`/api/documents/${documentId}/download-url`);
}

// —— Admin ——
export function listUsers() {
  return apiRequest<{ items: UserView[] }>("/api/admin/users");
}

export function resetUserMfa(userId: string) {
  return apiRequest<{ ok: boolean }>(`/api/admin/users/${userId}/mfa-reset`, {
    method: "POST",
  });
}

export type AdminPatientRef = {
  id: string;
  mrn: string;
  legalName: string;
  legalHold?: boolean;
};

export type CareTeamAssignment = {
  id: string;
  staffUserId: string;
  staffDisplayName: string;
  relation: string;
  active: boolean;
  startsAt: string;
  endsAt: string | null;
};

/** Exact legal name + MRN → admin ref (ADR-011). POST keeps PHI out of the URL. 404 on miss. */
export function lookupAdminPatient(input: { legalName: string; mrn: string }) {
  return apiRequest<AdminPatientRef>("/api/admin/patients/lookup", {
    method: "POST",
    json: input,
  });
}

export function listAdminCareTeam(patientId: string) {
  return apiRequest<{ patient: AdminPatientRef; assignments: CareTeamAssignment[] }>(
    `/api/admin/care-team?patientId=${encodeURIComponent(patientId)}`,
  );
}

export function assignAdminCareTeam(input: {
  patientId: string;
  staffUserId: string;
  relation: string;
  endsAt?: string;
}) {
  return apiRequest<{
    id: string;
    patientId: string;
    staffUserId: string;
    relation: string;
    endsAt: string | null;
    active: boolean;
  }>("/api/admin/care-team", { method: "POST", json: input });
}

export function removeAdminCareTeam(assignmentId: string) {
  return apiRequest<{ ok: boolean }>(`/api/admin/care-team/${assignmentId}`, {
    method: "DELETE",
  });
}

export function setPatientLegalHold(patientId: string, input: { hold: boolean; reason: string }) {
  return apiRequest<{ id: string; legalHold: boolean }>(
    `/api/admin/patients/${patientId}/legal-hold`,
    { method: "POST", json: input },
  );
}

export function updateUser(id: string, input: UpdateUserInput) {
  return apiRequest<UserView>(`/api/admin/users/${id}`, { method: "PATCH", json: input });
}

export function listAudit(query: AuditQueryInput = { page: 1, size: 20 }) {
  return apiRequest<Paginated<AuditEventView>>(
    `/api/admin/audit${qs({
      page: query.page,
      size: query.size,
      action: query.action,
      actorId: query.actorId,
      resourceId: query.resourceId,
      outcome: query.outcome,
      from: query.from,
      to: query.to,
    })}`,
  );
}

export function getHealth() {
  return apiRequest<{ status: string }>("/api/health");
}

/** Platform endpoint fns — used by H3-T7 storage spy (Week 1 case clients removed). */
export const endpointFns = {
  register,
  login,
  logout,
  getMe,
  getDocumentDownloadUrl,
  listUsers,
  updateUser,
  listAudit,
  getHealth,
} as const;
