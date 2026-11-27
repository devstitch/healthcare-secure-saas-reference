"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import {
  getClinicalDocumentDownloadUrl,
  PATIENT_UPLOAD_CATEGORIES,
  uploadPatientDocument,
  type PatientDocumentView,
  type PatientUploadCategory,
} from "@/client/api/healthcare";
import { DocumentViewer } from "@/components/documents/DocumentViewer";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { canOpenDocument, documentBlockReason } from "@/lib/document-access";

type Props = {
  patientId: string;
  initial: PatientDocumentView[];
};

function categoryLabel(category: string): string {
  const known = PATIENT_UPLOAD_CATEGORIES.find((c) => c.value === category);
  if (known) return known.label;
  return category.replaceAll("_", " ").toLowerCase();
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(d);
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Patient documents: list DTO fields only + upload limited categories (H20 / HC-04).
 */
export function DocumentsPanel({ patientId, initial }: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [docs, setDocs] = useState(initial);
  const [category, setCategory] = useState<PatientUploadCategory>("ID_CARD");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [viewer, setViewer] = useState<{
    id: string;
    mimeType: string;
    title: string;
  } | null>(null);

  async function onUpload(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Choose a file to upload.");
      return;
    }
    setUploading(true);
    try {
      const created = await uploadPatientDocument(patientId, category, file);
      setDocs((prev) => [created, ...prev]);
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 413 || err.code === "PAYLOAD_TOO_LARGE") {
          setError("That file is too large. Use a file under 20 MB.");
        } else if (err.status === 415 || err.code === "UNSUPPORTED_MEDIA") {
          setError("That file type is not supported. Use a PDF or common image format.");
        } else {
          setError("Could not upload the document. Try again.");
        }
      } else {
        setError("Could not upload the document. Try again.");
      }
    } finally {
      setUploading(false);
    }
  }

  async function onDownload(doc: PatientDocumentView) {
    if (!canOpenDocument(doc)) return;
    setError(null);
    try {
      const res = await getClinicalDocumentDownloadUrl(doc.id);
      // Fresh download URL — navigate immediately; never keep in component state (H25).
      window.location.assign(res.url);
    } catch {
      setError("Could not download the document.");
    }
  }

  return (
    <div className="space-y-8" data-testid="documents-panel">
      <form
        onSubmit={onUpload}
        className="space-y-4 rounded-xl border border-[var(--sf-border)] bg-white p-4"
        data-testid="document-upload-form"
      >
        <h2 className="text-sm font-semibold text-[var(--sf-ink)]">Upload a document</h2>
        <div className="space-y-2">
          <Label htmlFor="doc-category">Category</Label>
          <select
            id="doc-category"
            data-testid="doc-category"
            className="h-10 w-full rounded-md border border-[var(--sf-border)] bg-white px-3 text-sm"
            value={category}
            onChange={(e) => setCategory(e.target.value as PatientUploadCategory)}
          >
            {PATIENT_UPLOAD_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="doc-file">File</Label>
          <input
            id="doc-file"
            ref={fileRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            data-testid="doc-file"
            className="block w-full text-sm text-[var(--sf-ink)]"
          />
        </div>
        {error ? (
          <Alert variant="destructive" data-testid="doc-upload-error">
            {error}
          </Alert>
        ) : null}
        <Button type="submit" disabled={uploading} data-testid="doc-upload-submit">
          {uploading ? "Uploading…" : "Upload"}
        </Button>
      </form>

      <section aria-labelledby="docs-list-heading" className="space-y-3">
        <h2 id="docs-list-heading" className="text-lg font-semibold text-[var(--sf-ink)]">
          Your documents
        </h2>
        {docs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--sf-border)] bg-white p-6 text-sm text-[var(--sf-muted)]">
            No documents yet. Upload an ID or insurance card, or wait for your care team to share
            results.
          </p>
        ) : (
          <ul className="space-y-3" data-testid="documents-list">
            {docs.map((doc) => (
              <li
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--sf-border)] bg-white px-4 py-3"
                data-testid="document-row"
                data-category={doc.category}
                data-scan={doc.scanStatus}
              >
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-[var(--sf-ink)]">{categoryLabel(doc.category)}</p>
                  <p className="mt-0.5 text-xs text-[var(--sf-muted)]">
                    {formatWhen(doc.createdAt)} · {formatSize(doc.sizeBytes)} ·{" "}
                    {doc.scanStatus.replaceAll("_", " ")}
                    {doc.sharedWithPatient ? " · Shared by care team" : ""}
                  </p>
                  {(() => {
                    const block = documentBlockReason(doc);
                    return block ? (
                      <p className="mt-1 text-xs text-amber-800" data-testid="doc-block-reason">
                        {block}
                      </p>
                    ) : null;
                  })()}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!canOpenDocument(doc)}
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
                    disabled={!canOpenDocument(doc)}
                    data-testid="doc-download"
                    onClick={() => void onDownload(doc)}
                  >
                    Download
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <DocumentViewer
        open={viewer !== null}
        documentId={viewer?.id ?? null}
        mimeType={viewer?.mimeType ?? null}
        title={viewer?.title ?? "Document"}
        onClose={() => setViewer(null)}
      />
    </div>
  );
}
