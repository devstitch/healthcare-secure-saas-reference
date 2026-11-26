import { publicConfig } from "@/client/config";
import { loginRedirectUrl } from "@/shared/security/safe-next-path";
import { ApiError, parseApiErrorResponse } from "./errors";
import { clearQueryClient } from "./query-client";

function expiredLoginUrl(): string {
  const next = typeof window !== "undefined" ? window.location.pathname : null;
  return loginRedirectUrl({ expired: true, next });
}

export type ApiRequestOptions = {
  method?: string;
  /** JSON body — never logged. */
  json?: unknown;
  /** Raw body (e.g. FormData for uploads). */
  body?: BodyInit | null;
  headers?: HeadersInit;
  timeoutMs?: number;
  requestId?: string;
  signal?: AbortSignal;
  /** Override fetch (tests). */
  fetchImpl?: typeof fetch;
  /**
   * When true (default), 401 clears the query cache and runs the unauthenticated handler.
   * Set false for login/register so bad credentials do not look like session expiry (H4).
   */
  handleUnauthorized?: boolean;
};

const DEFAULT_TIMEOUT_MS = 30_000;

let onUnauthenticated: () => void = () => {
  if (typeof window !== "undefined") {
    window.location.assign(expiredLoginUrl());
  }
};

/** Injected for tests (H3-T5) and custom hosts. */
export function setOnUnauthenticated(handler: () => void): void {
  onUnauthenticated = handler;
}

export function resetOnUnauthenticated(): void {
  onUnauthenticated = () => {
    if (typeof window !== "undefined") {
      window.location.assign(expiredLoginUrl());
    }
  };
}

function buildUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const base = publicConfig.apiBaseUrl.replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Same-origin fetch wrapper (docs/03 §7).
 * Always sends credentials: 'include'. Never logs bodies/tokens.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    method = "GET",
    json,
    body,
    headers: initHeaders,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    requestId,
    signal: outerSignal,
    fetchImpl = fetch,
    handleUnauthorized = true,
  } = options;

  const headers = new Headers(initHeaders);
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (requestId) {
    headers.set("X-Request-Id", requestId);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onOuterAbort = () => controller.abort();
  if (outerSignal) {
    if (outerSignal.aborted) controller.abort();
    else outerSignal.addEventListener("abort", onOuterAbort, { once: true });
  }

  let res: Response;
  try {
    res = await fetchImpl(buildUrl(path), {
      method,
      credentials: "include",
      headers,
      body: json !== undefined ? JSON.stringify(json) : body,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(408, "INTERNAL", "Request timed out", "unknown");
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (outerSignal) outerSignal.removeEventListener("abort", onOuterAbort);
  }

  if (res.status === 401) {
    if (handleUnauthorized) {
      clearQueryClient();
      onUnauthenticated();
    }
    throw await parseApiErrorResponse(res);
  }

  if (!res.ok) {
    throw await parseApiErrorResponse(res);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    // Successful non-JSON is unexpected for our API — treat as INTERNAL without echoing body.
    throw new ApiError(res.status, "INTERNAL", "Something went wrong", "unknown");
  }

  return (await res.json()) as T;
}
