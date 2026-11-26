import type {
  AssignInput,
  AuditQueryInput,
  BreakGlassInput,
  CreateCaseInput,
  LoginInput,
  NoteBodyInput,
  PaginationInput,
  RegisterInput,
  RevealInput,
  TransitionInput,
  UpdateCaseInput,
  UpdateUserInput,
} from "@/shared/schemas";
import type {
  AdminCaseView,
  AuditEventView,
  CustomerCaseView,
  DocumentMeta,
  TeamCaseView,
  UserView,
} from "@/shared/types/dto";
import { apiRequest } from "./client";

export type MeResponse = {
  id: string;
  email: string;
  role: "PATIENT" | "FRONT_DESK" | "CLINICIAN" | "ADMIN" | "PRIVACY_OFFICER";
  idleTimeoutSeconds?: number;
  mfaCompleted?: boolean;
};

export type CaseView = CustomerCaseView | TeamCaseView | AdminCaseView;

export type Paginated<T> = {
  items: T[];
  page: number;
  size: number;
  total: number;
};

export type RevealResponse = {
  field: RevealInput["field"];
  value: string | Record<string, string>;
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

// —— Cases ——
export function listCases(pagination: PaginationInput = { page: 1, size: 20 }) {
  return apiRequest<Paginated<CaseView>>(
    `/api/cases${qs({ page: pagination.page, size: pagination.size })}`,
  );
}

export function createCase(input: CreateCaseInput) {
  return apiRequest<CaseView>("/api/cases", { method: "POST", json: input });
}

export function getCase(id: string) {
  return apiRequest<CaseView>(`/api/cases/${id}`);
}

export function updateCase(id: string, input: UpdateCaseInput) {
  return apiRequest<CaseView>(`/api/cases/${id}`, { method: "PATCH", json: input });
}

export function transitionCase(id: string, input: TransitionInput) {
  return apiRequest<CaseView>(`/api/cases/${id}/transitions`, { method: "POST", json: input });
}

/** Sensitive — never put the result in the query cache (use mutation gcTime: 0). */
export function revealCase(id: string, input: RevealInput) {
  return apiRequest<RevealResponse>(`/api/cases/${id}/reveal`, { method: "POST", json: input });
}

export function addCaseNote(id: string, input: NoteBodyInput) {
  return apiRequest<{ id: string }>(`/api/cases/${id}/notes`, { method: "POST", json: input });
}

export function listCaseDocuments(id: string) {
  return apiRequest<{ items: DocumentMeta[] }>(`/api/cases/${id}/documents`);
}

export function uploadCaseDocument(id: string, file: Blob, filename: string) {
  const body = new FormData();
  body.append("file", file, filename);
  return apiRequest<DocumentMeta>(`/api/cases/${id}/documents`, { method: "POST", body });
}

export function getDocumentDownloadUrl(documentId: string) {
  return apiRequest<DownloadUrlResponse>(`/api/documents/${documentId}/download-url`);
}

// —— Admin ——
export function assignCase(id: string, input: AssignInput) {
  return apiRequest<CaseView>(`/api/admin/cases/${id}/assign`, { method: "POST", json: input });
}

export function startBreakGlass(input: BreakGlassInput) {
  return apiRequest<{ expiresAt: string }>("/api/admin/break-glass", {
    method: "POST",
    json: input,
  });
}

export function listUsers() {
  return apiRequest<{ items: UserView[] }>("/api/admin/users");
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

/** All endpoint fns — used by H3-T7 storage spy. */
export const endpointFns = {
  register,
  login,
  logout,
  getMe,
  listCases,
  createCase,
  getCase,
  updateCase,
  transitionCase,
  revealCase,
  addCaseNote,
  listCaseDocuments,
  uploadCaseDocument,
  getDocumentDownloadUrl,
  assignCase,
  startBreakGlass,
  listUsers,
  updateUser,
  listAudit,
  getHealth,
} as const;
