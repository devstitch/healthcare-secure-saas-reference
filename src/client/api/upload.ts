import { publicConfig } from "@/client/config";
import { ApiError, parseApiErrorResponse } from "./errors";
import type { DocumentMeta } from "@/shared/types/dto";

export type UploadProgressOptions = {
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
};

/**
 * Multipart upload with progress + abort via XHR (fetch has no upload progress).
 * Same credentials / error contract as apiRequest.
 */
export function uploadCaseDocumentWithProgress(
  caseId: string,
  file: Blob,
  filename: string,
  options: UploadProgressOptions = {},
): Promise<DocumentMeta> {
  const base = publicConfig.apiBaseUrl.replace(/\/$/, "");
  const url = `${base}/api/cases/${caseId}/documents`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.withCredentials = true;
    xhr.responseType = "json";

    const onAbort = () => {
      xhr.abort();
    };
    if (options.signal) {
      if (options.signal.aborted) {
        reject(new ApiError(408, "INTERNAL", "Request timed out", "unknown"));
        return;
      }
      options.signal.addEventListener("abort", onAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !options.onProgress) return;
      const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
      options.onProgress(pct);
    };

    xhr.onload = () => {
      options.signal?.removeEventListener("abort", onAbort);
      const status = xhr.status;
      if (status === 401) {
        void parseXhrError(xhr).then(reject);
        return;
      }
      if (status < 200 || status >= 300) {
        void parseXhrError(xhr).then(reject);
        return;
      }
      const data = xhr.response as DocumentMeta | null;
      if (!data || typeof data !== "object" || typeof data.id !== "string") {
        reject(new ApiError(status || 500, "INTERNAL", "Something went wrong", "unknown"));
        return;
      }
      options.onProgress?.(100);
      resolve(data);
    };

    xhr.onerror = () => {
      options.signal?.removeEventListener("abort", onAbort);
      reject(new ApiError(500, "INTERNAL", "Something went wrong", "unknown"));
    };

    xhr.onabort = () => {
      options.signal?.removeEventListener("abort", onAbort);
      reject(new ApiError(408, "INTERNAL", "Upload cancelled", "unknown"));
    };

    const body = new FormData();
    body.append("file", file, filename);
    xhr.send(body);
  });
}

async function parseXhrError(xhr: XMLHttpRequest): Promise<ApiError> {
  const headers = new Headers();
  const raw = xhr.getAllResponseHeaders();
  for (const line of raw.trim().split(/[\r\n]+/)) {
    const idx = line.indexOf(":");
    if (idx > 0) headers.append(line.slice(0, idx).trim(), line.slice(idx + 1).trim());
  }
  const res = new Response(xhr.response ? JSON.stringify(xhr.response) : null, {
    status: xhr.status,
    headers,
  });
  return parseApiErrorResponse(res);
}
