"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/client/api";
import { getDocumentViewUrl } from "@/client/api/healthcare";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";

type Props = {
  documentId: string | null;
  mimeType: string | null;
  title: string;
  open: boolean;
  onClose: () => void;
};

/**
 * Secure in-app viewer (H25 / HC-27).
 * Fetches /view-url on open; URL lives only in component state for the viewer lifetime;
 * cleared on close/unmount. PDFs use iframe sandbox with no allow-scripts; images use <img>.
 */
export function DocumentViewer({ documentId, mimeType, title, open, onClose }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !documentId) {
      setUrl(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setUrl(null);
    void (async () => {
      try {
        const res = await getDocumentViewUrl(documentId);
        if (!cancelled) setUrl(res.url);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError && err.status === 403
              ? "This document is not ready to view yet."
              : "Could not open document.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      setUrl(null);
    };
  }, [open, documentId]);

  function handleClose() {
    setUrl(null);
    setError(null);
    onClose();
  }

  const isImage = Boolean(mimeType?.startsWith("image/"));

  return (
    <Dialog open={open} title={title} onClose={handleClose} size="lg">
      <div className="space-y-3" data-testid="document-viewer">
        {loading ? <p className="text-sm text-[var(--sf-muted)]">Loading…</p> : null}
        {error ? (
          <Alert variant="destructive" data-testid="viewer-error">
            {error}
          </Alert>
        ) : null}
        {url && isImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed object URL
          <img
            src={url}
            alt=""
            className="max-h-[70vh] w-full object-contain"
            data-testid="viewer-image"
          />
        ) : null}
        {url && !isImage ? (
          <iframe
            title={title}
            src={url}
            /* Empty sandbox: no allow-scripts (H25-T2 / HC-27). */
            sandbox=""
            className="h-[70vh] w-full rounded-md border border-[var(--sf-border)] bg-white"
            data-testid="viewer-iframe"
          />
        ) : null}
        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={handleClose} data-testid="viewer-close">
            Close
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
