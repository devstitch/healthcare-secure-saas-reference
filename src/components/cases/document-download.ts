export const DOWNLOAD_MSG = {
  rateLimited: "Too many downloads, wait a minute",
  generic: "Something went wrong",
  pendingTooltip: "Available after the file is scanned and ready",
} as const;

export function downloadErrorMessage(status: number): string {
  if (status === 429) return DOWNLOAD_MSG.rateLimited;
  if (status === 403 || status === 404) return DOWNLOAD_MSG.generic;
  return DOWNLOAD_MSG.generic;
}
