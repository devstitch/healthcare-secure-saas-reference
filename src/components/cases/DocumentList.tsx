"use client";

import { useState } from "react";
import { DocumentDownloadButton } from "@/components/cases/DocumentDownloadButton";
import {
  formatBytes,
  scanStatusLabel,
} from "@/components/cases/document-upload";
import { Alert } from "@/components/ui/alert";
import type { DocumentMeta } from "@/shared/types/dto";

type DocumentListProps = {
  documents: DocumentMeta[];
  /** Gate download on allowedActions.includes("download"). */
  canDownload?: boolean;
  assignUrl?: (url: string) => void;
};

/**
 * Document metadata + optional download.
 * Never render file previews (no img/iframe/object) or signed URLs.
 */
export function DocumentList({
  documents,
  canDownload = false,
  assignUrl,
}: DocumentListProps) {
  const [error, setError] = useState<string | null>(null);

  if (documents.length === 0) {
    return (
      <p className="text-sm text-[var(--sf-muted)]" data-testid="document-list-empty">
        No documents uploaded yet.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {error ? (
        <Alert variant="destructive" data-testid="download-error">
          {error}
        </Alert>
      ) : null}
      <ul className="space-y-2" data-testid="document-list">
        {documents.map((doc) => (
          <li
            key={doc.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)]/60 px-3 py-2.5 text-sm"
            data-testid="document-item"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="truncate font-medium text-[var(--sf-ink)]" data-testid="document-name">
                {doc.name}
              </p>
              <p className="text-xs text-[var(--sf-muted)]" data-testid="document-size">
                {formatBytes(doc.sizeBytes)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-[var(--sf-muted)] ring-1 ring-[var(--sf-border)]"
                data-testid="document-scan-status"
              >
                {scanStatusLabel(doc.scanStatus)}
              </span>
              <DocumentDownloadButton
                documentId={doc.id}
                scanStatus={doc.scanStatus}
                canDownload={canDownload}
                assignUrl={assignUrl}
                onError={(message) => setError(message)}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
