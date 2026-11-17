"use client";

import { useState } from "react";
import { ApiError, getDocumentDownloadUrl } from "@/client/api";
import {
  DOWNLOAD_MSG,
  downloadErrorMessage,
} from "@/components/cases/document-download";
import { Button } from "@/components/ui/button";

type DocumentDownloadButtonProps = {
  documentId: string;
  scanStatus: string;
  /** When false, render nothing (admin without break-glass / no download action). */
  canDownload: boolean;
  onError?: (message: string) => void;
  /** Injected for tests — defaults to window.location.assign. */
  assignUrl?: (url: string) => void;
};

/**
 * Fetches a fresh signed URL per click and navigates immediately.
 * The URL is never kept in React state, never rendered, never logged.
 */
export function DocumentDownloadButton({
  documentId,
  scanStatus,
  canDownload,
  onError,
  assignUrl,
}: DocumentDownloadButtonProps) {
  const [busy, setBusy] = useState(false);

  if (!canDownload) return null;

  const ready = scanStatus === "CLEAN";

  async function onClick() {
    if (!ready || busy) return;
    setBusy(true);
    try {
      const result = await getDocumentDownloadUrl(documentId);
      const url = result.url;
      // Navigate in the same tick — do not setState with the URL.
      (assignUrl ?? ((u: string) => window.location.assign(u)))(url);
    } catch (err: unknown) {
      const message =
        err instanceof ApiError ? downloadErrorMessage(err.status) : DOWNLOAD_MSG.generic;
      onError?.(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={!ready || busy}
      title={!ready ? DOWNLOAD_MSG.pendingTooltip : undefined}
      data-testid="document-download"
      data-document-id={documentId}
      onClick={() => void onClick()}
    >
      {busy ? "Downloading…" : "Download"}
    </Button>
  );
}
