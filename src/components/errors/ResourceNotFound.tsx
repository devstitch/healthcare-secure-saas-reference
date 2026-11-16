"use client";

import { ApiError } from "@/client/api";
import { NotFoundView } from "@/components/errors/NotFoundView";

/**
 * Maps API 404 and 403 on resource pages to the same NotFound UI (AC-01).
 * Do not branch copy on status — forbidden and missing must look identical.
 */
export function ResourceNotFound({ error }: { error: ApiError | { status: number } }) {
  if (error.status === 404 || error.status === 403) {
    return <NotFoundView />;
  }
  return null;
}

export function isResourceUnavailable(error: unknown): error is ApiError {
  return error instanceof ApiError && (error.status === 404 || error.status === 403);
}
