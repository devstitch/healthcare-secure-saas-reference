export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_DOCS_PER_CASE = 5;

export const ACCEPT_ATTR = "application/pdf,image/jpeg,image/png";

const ALLOWED_EXT = new Set(["pdf", "jpg", "jpeg", "png"]);
const ALLOWED_MIME = new Set(["application/pdf", "image/jpeg", "image/png"]);

export const UPLOAD_MSG = {
  tooLargeClient: "File is larger than 10 MB",
  tooLargeServer: "File is larger than 10 MB",
  badType: "Only PDF, JPG or PNG files",
  tooMany: "This case already has 5 documents",
  generic: "Something went wrong",
  maxReached: "This case already has 5 documents",
} as const;

export type ClientUploadReject = {
  ok: false;
  message: string;
};

export type ClientUploadOk = {
  ok: true;
};

export function validateUploadFile(
  file: File,
  currentDocCount: number,
): ClientUploadOk | ClientUploadReject {
  if (currentDocCount >= MAX_DOCS_PER_CASE) {
    return { ok: false, message: UPLOAD_MSG.maxReached };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, message: UPLOAD_MSG.tooLargeClient };
  }
  const ext = extensionOf(file.name);
  if (!ext || !ALLOWED_EXT.has(ext)) {
    return { ok: false, message: UPLOAD_MSG.badType };
  }
  // UX-only MIME check — server still verifies magic bytes.
  if (file.type && !ALLOWED_MIME.has(file.type)) {
    return { ok: false, message: UPLOAD_MSG.badType };
  }
  return { ok: true };
}

function extensionOf(name: string): string | null {
  const base = name.split(/[/\\]/).pop() ?? name;
  const i = base.lastIndexOf(".");
  if (i <= 0 || i === base.length - 1) return null;
  return base.slice(i + 1).toLowerCase();
}

export function uploadErrorMessage(status: number, code?: string): string {
  if (status === 413) return UPLOAD_MSG.tooLargeServer;
  if (status === 415) return UPLOAD_MSG.badType;
  if (status === 409) return UPLOAD_MSG.tooMany;
  if (status === 403 || status === 404) return UPLOAD_MSG.generic;
  void code;
  return UPLOAD_MSG.generic;
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function scanStatusLabel(status: string): "Pending" | "Ready" | "Blocked" | string {
  if (status === "PENDING") return "Pending";
  if (status === "CLEAN") return "Ready";
  if (status === "INFECTED") return "Blocked";
  return status;
}
