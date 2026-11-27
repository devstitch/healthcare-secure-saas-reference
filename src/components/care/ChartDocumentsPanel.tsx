"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  getClinicalDocumentDownloadUrl,
  shareDocumentWithPatient,
  unshareDocumentWithPatient,
} from "@/client/api/healthcare";
import { DocumentViewer } from "@/components/documents/DocumentViewer";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/Dialog";
import { canOpenDocument, documentBlockReason } from "@/lib/document-access";

export type ChartDocument = {
  id: string;
  category: string;
  mimeType: string;
  sizeBytes: number;
  scanStatus: string;
  sharedWithPatient: boolean;
  createdAt: string;
  integrityFailed?: boolean;
};

type Props = {
  documents: ChartDocument[];
};

function categoryLabel(category: string): string {
  return category.replaceAll("_", " ");
}

/**
 * Clinician chart Documents tab: view, download, share/unshare (H25).
 */
export function ChartDocumentsPanel({ documents }: Props) {
  const router = useRouter();
  const [docs, setDocs] = useState(documents);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{
    id: string;
    mimeType: string;
    title: string;
  } | null>(null);
  const [shareTarget, setShareTarget] = useState<ChartDocument | null>(null);

  async function onDownload(doc: ChartDocument) {
    if (!canOpenDocument(doc)) return;
    setError(null);
    try {
      const res = await getClinicalDocumentDownloadUrl(doc.id);
      // Navigate immediately; do not keep the signed URL in React state (H25).
      window.location.assign(res.url);
    } catch {
      setError("Could not download the document.");
    }
  }

  async function confirmShare() {
    if (!shareTarget) return;
    setBusyId(shareTarget.id);
    setError(null);
    try {
      const res = await shareDocumentWithPatient(shareTarget.id);
      setDocs((prev) =>
        prev.map((d) =>
          d.id === shareTarget.id ? { ...d, sharedWithPatient: res.sharedWithPatient } : d,
        ),
      );
      setShareTarget(null);
      router.refresh();
    } catch {
      setError("Could not share the document.");
    } finally {
      setBusyId(null);
    }
  }

  async function onUnshare(doc: ChartDocument) {
    setBusyId(doc.id);
    setError(null);
    try {
      const res = await unshareDocumentWithPatient(doc.id);
      setDocs((prev) =>
        prev.map((d) => (d.id === doc.id ? { ...d, sharedWithPatient: res.sharedWithPatient } : d)),
      );
      router.refresh();
    } catch {
      setError("Could not unshare the document.");
    } finally {
      setBusyId(null);
    }
  }

  if (docs.length === 0) {
    return <p className="text-sm text-[var(--sf-muted)]">No documents.</p>;
  }

  return (
    <div className="space-y-3" data-testid="chart-documents-panel">
      {error ? (
        <Alert variant="destructive" data-testid="chart-docs-error">
          {error}
        </Alert>
      ) : null}

      <ul className="space-y-3" data-testid="chart-documents-list">
        {docs.map((doc) => {
          const openable = canOpenDocument(doc);
          const block = documentBlockReason(doc);
          return (
            <li
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sf-border)] pb-3 last:border-0"
              data-testid="chart-document-row"
              data-scan={doc.scanStatus}
              data-shared={doc.sharedWithPatient ? "true" : "false"}
              data-integrity-failed={doc.integrityFailed || doc.scanStatus === "INFECTED" ? "true" : "false"}
            >
              <div className="min-w-0 text-sm">
                <p className="font-medium text-[var(--sf-ink)]">{categoryLabel(doc.category)}</p>
                <p className="mt-0.5 text-xs text-[var(--sf-muted)]">
                  {doc.scanStatus.replaceAll("_", " ")}
                  {doc.sharedWithPatient ? (
                    <span data-testid="shared-badge"> · Shared with patient</span>
                  ) : null}
                </p>
                {block ? (
                  <p className="mt-1 text-xs text-amber-800" data-testid="doc-block-reason">
                    {block}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!openable}
                  data-testid="doc-view"
                  onClick={() =>
                    setViewer({
                      id: doc.id,
                      mimeType: doc.mimeType,
                      title: categoryLabel(doc.category),
                    })
                  }
                >
                  View
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!openable}
                  data-testid="doc-download"
                  onClick={() => void onDownload(doc)}
                >
                  Download
                </Button>
                {doc.sharedWithPatient ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyId === doc.id}
                    data-testid="doc-unshare"
                    onClick={() => void onUnshare(doc)}
                  >
                    Unshare
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyId === doc.id || !openable}
                    data-testid="doc-share"
                    onClick={() => setShareTarget(doc)}
                  >
                    Share with patient
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <DocumentViewer
        open={viewer !== null}
        documentId={viewer?.id ?? null}
        mimeType={viewer?.mimeType ?? null}
        title={viewer?.title ?? "Document"}
        onClose={() => setViewer(null)}
      />

      <Dialog
        open={shareTarget !== null}
        title="Share with patient"
        onClose={() => setShareTarget(null)}
      >
        <div className="space-y-3" data-testid="share-confirm-dialog">
          <p className="text-sm text-[var(--sf-ink)]">
            The patient will be able to view and download this document in their portal. Only share
            documents that are appropriate for the patient to see.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShareTarget(null)}
              data-testid="share-cancel"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={busyId === shareTarget?.id}
              onClick={() => void confirmShare()}
              data-testid="share-confirm"
            >
              Share
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
