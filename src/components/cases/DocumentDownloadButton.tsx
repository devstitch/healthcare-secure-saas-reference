"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError, getDocumentDownloadUrl } from "@/client/api";
import {
  DOWNLOAD_MSG,
  downloadErrorMessage,
} from "@/components/cases/document-download";
import { cn } from "@/lib/utils";

type DocumentDownloadButtonProps = {
  documentId: string;
  scanStatus: string;
  /** When false, render nothing (admin without break-glass / no download action). */
  canDownload: boolean;
  onError?: (message: string) => void;
  /** Injected for tests — defaults to a temporary anchor click (F-10). */
  assignUrl?: (url: string) => void;
};

const ANIM_RESET_MS = 2100;

function openSignedUrl(url: string): void {
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener noreferrer";
  a.target = "_blank";
  a.download = "";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Fetches a fresh signed URL per click and opens it without navigating the app tab away.
 * The URL is never kept in React state, never rendered, never logged.
 * Visual: CodePen-style arrow → check download animation (CSS only).
 */
export function DocumentDownloadButton({
  documentId,
  scanStatus,
  canDownload,
  onError,
  assignUrl,
}: DocumentDownloadButtonProps) {
  const [busy, setBusy] = useState(false);
  const [animating, setAnimating] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  if (!canDownload) return null;

  const ready = scanStatus === "CLEAN";

  async function onClick() {
    if (!ready || busy) return;
    if (resetTimer.current) clearTimeout(resetTimer.current);
    setBusy(true);
    setAnimating(true);
    try {
      const result = await getDocumentDownloadUrl(documentId);
      const url = result.url;
      // Open in the same tick — do not setState with the URL.
      (assignUrl ?? openSignedUrl)(url);
      resetTimer.current = setTimeout(() => setAnimating(false), ANIM_RESET_MS);
    } catch (err: unknown) {
      setAnimating(false);
      const message =
        err instanceof ApiError ? downloadErrorMessage(err.status) : DOWNLOAD_MSG.generic;
      onError?.(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={!ready || busy}
      title={!ready ? DOWNLOAD_MSG.pendingTooltip : "Download"}
      aria-label={busy ? "Downloading" : animating ? "Downloaded" : "Download"}
      data-testid="document-download"
      data-document-id={documentId}
      className={cn("sf-dl-btn", animating && "sf-dl-btn--active")}
      onClick={() => void onClick()}
    >
      <span className="sf-dl-btn__label">Download</span>
      <span className="sf-dl-btn__icon" aria-hidden>
        <span className="sf-dl-btn__ring">
          <span className="sf-dl-btn__shaft-wrap">
            <span className="sf-dl-btn__shaft" />
          </span>
          <span className="sf-dl-btn__point" />
        </span>
      </span>
    </button>
  );
}
