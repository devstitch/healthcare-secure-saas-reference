export type ApiErrorField = {
  path: string;
  issue: string;
};

export type ApiErrorCode =
  | "VALIDATION_FAILED"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_TRANSITION"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA"
  | "RATE_LIMITED"
  | "INTERNAL"
  | string;

/**
 * Browser-side mirror of docs/09 §1 error contract.
 * Never includes raw response text for unknown shapes.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly requestId: string;
  readonly fields?: ApiErrorField[];
  /** Seconds from Retry-After header when present (H4 rate limit UX). */
  readonly retryAfterSeconds?: number;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    requestId: string,
    fields?: ApiErrorField[],
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.fields = fields;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

type ErrorBody = {
  error?: {
    code?: unknown;
    message?: unknown;
    requestId?: unknown;
    fields?: unknown;
  };
};

function isField(value: unknown): value is ApiErrorField {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.path === "string" && typeof v.issue === "string";
}

export function parseRetryAfterSeconds(header: string | null): number | undefined {
  if (!header) return undefined;
  const asInt = Number.parseInt(header, 10);
  if (Number.isFinite(asInt) && asInt >= 0) return asInt;
  const date = Date.parse(header);
  if (Number.isFinite(date)) {
    return Math.max(0, Math.ceil((date - Date.now()) / 1000));
  }
  return undefined;
}

export async function parseApiErrorResponse(res: Response): Promise<ApiError> {
  const retryAfterSeconds = parseRetryAfterSeconds(res.headers.get("Retry-After"));
  const fallback = new ApiError(
    res.status || 500,
    "INTERNAL",
    "Something went wrong",
    "unknown",
    undefined,
    retryAfterSeconds,
  );

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return fallback;
  }

  if (!body || typeof body !== "object") return fallback;
  const err = (body as ErrorBody).error;
  if (!err || typeof err !== "object") return fallback;

  const code = typeof err.code === "string" && err.code.length > 0 ? err.code : "INTERNAL";
  const message =
    typeof err.message === "string" && err.message.length > 0
      ? err.message
      : "Something went wrong";
  const requestId =
    typeof err.requestId === "string" && err.requestId.length > 0 ? err.requestId : "unknown";

  let fields: ApiErrorField[] | undefined;
  if (Array.isArray(err.fields)) {
    fields = err.fields.filter(isField);
  }

  if (code === "INTERNAL" && message === "Something went wrong" && requestId === "unknown") {
    return fallback;
  }

  return new ApiError(res.status, code, message, requestId, fields, retryAfterSeconds);
}
