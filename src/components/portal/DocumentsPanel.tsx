"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent, type FormEvent, type ReactNode } from "react";
import {
  CloudUpload,
  Download,
  Eye,
  FileImage,
  FileText,
  IdCard,
  Shield,
  Upload,
} from "lucide-react";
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
import { canOpenDocument, documentBlockReason } from "@/lib/document-access";
import { cn } from "@/lib/utils";

type Props = {
  patientId: string;
  initial: PatientDocumentView[];
};

function categoryLabel(category: string): string {
  const known = PATIENT_UPLOAD_CATEGORIES.find((c) => c.value === category);
  if (known) return known.label;
  return category
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(d);
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function categoryIcon(category: string): ReactNode {
  switch (category) {
    case "ID_CARD":
      return <IdCard className="h-4 w-4" aria-hidden />;
    case "INSURANCE_CARD":
      return <Shield className="h-4 w-4" aria-hidden />;
    case "CONSENT":
      return <Shield className="h-4 w-4" aria-hidden />;
    case "IMAGING_REPORT":
      return <FileImage className="h-4 w-4" aria-hidden />;
    default:
      return <FileText className="h-4 w-4" aria-hidden />;
  }
}

function scanBadge(status: string): { label: string; className: string } | null {
  if (status === "CLEAN") {
    return {
      label: "CLEAN",
      className: "bg-[#ECFDF5] text-[#047857] ring-[#A7F3D0]",
    };
  }
  if (status === "PENDING" || status === "SCANNING") {
    return {
      label: status.replaceAll("_", " "),
      className: "bg-[#FFFBEB] text-[#B45309] ring-[#FDE68A]",
    };
  }
  if (status === "INFECTED" || status === "FAILED") {
    return {
      label: status.replaceAll("_", " "),
      className: "bg-[#FEF2F2] text-[#B91C1C] ring-[#FECACA]",
    };
  }
  return {
    label: status.replaceAll("_", " "),
    className: "bg-[#F1F5F9] text-[#475569] ring-[#E2E8F0]",
  };
}

/**
 * Patient documents: list DTO fields only + upload limited categories (H20 / HC-04).
 */
export function DocumentsPanel({ patientId, initial }: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [docs, setDocs] = useState(initial);
  const [category, setCategory] = useState<PatientUploadCategory>("ID_CARD");
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [viewer, setViewer] = useState<{
    id: string;
    mimeType: string;
    title: string;
  } | null>(null);

  async function uploadFile(file: File) {
    setError(null);
    setFileName(file.name);
    setUploading(true);
    try {
      const created = await uploadPatientDocument(patientId, category, file);
      setDocs((prev) => [created, ...prev]);
      setFileName(null);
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

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Choose a file to upload.");
      return;
    }
    void uploadFile(file);
  }

  function onFileInputChange() {
    const file = fileRef.current?.files?.[0] ?? null;
    setFileName(file?.name ?? null);
    setError(null);
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const dt = new DataTransfer();
    dt.items.add(file);
    if (fileRef.current) fileRef.current.files = dt.files;
    setFileName(file.name);
    setError(null);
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
        onSubmit={onSubmit}
        className="relative space-y-4 rounded-2xl border border-[#E6EAF2] bg-white p-5 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)] sm:p-6"
        data-testid="document-upload-form"
      >
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
            <CloudUpload className="h-4 w-4" aria-hidden />
          </span>
          <h2 className="text-base font-semibold text-[#0F172A]">Upload a document</h2>
        </div>

        {/* Category kept for API + H20-T1; visually hidden — file upload UI only. */}
        <select
          id="doc-category"
          data-testid="doc-category"
          tabIndex={-1}
          aria-hidden
          value={category}
          onChange={(e) => setCategory(e.target.value as PatientUploadCategory)}
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            padding: 0,
            margin: -1,
            overflow: "hidden",
            clip: "rect(0, 0, 0, 0)",
            whiteSpace: "nowrap",
            borderWidth: 0,
          }}
        >
          {PATIENT_UPLOAD_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        {/* Input nested in label — most reliable way to open the OS file picker. */}
        <label
          data-testid="doc-dropzone"
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDrop={onDrop}
          className={cn(
            "flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[#93C5FD] bg-[#F8FAFC] px-6 py-10 text-center transition-colors",
            uploading
              ? "pointer-events-none cursor-wait opacity-70"
              : "cursor-pointer hover:bg-[#F0F7FF]",
          )}
        >
          <input
            id="doc-file"
            ref={fileRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/jpeg,image/png,image/webp"
            data-testid="doc-file"
            disabled={uploading}
            onChange={onFileInputChange}
            className="hidden"
          />
          <CloudUpload className="mb-4 h-10 w-10 text-[#0C5FFC]" aria-hidden />
          <span className="inline-flex h-10 items-center justify-center rounded-full bg-[#0C5FFC] px-6 text-sm font-semibold text-white">
            {uploading ? "Uploading…" : "Browse"}
          </span>
          <p className="mt-3 text-sm text-[#94A3B8]">
            {fileName ? fileName : "drop a file here"}
          </p>
          <p className="mt-2 text-sm text-[#64748B]">
            File supported: pdf, png, jpg &amp; webp
          </p>
        </label>

        {error ? (
          <Alert variant="destructive" data-testid="doc-upload-error">
            {error}
          </Alert>
        ) : null}

        {/* Explicit submit kept as backup if auto-upload is interrupted. */}
        <Button
          type="submit"
          disabled={uploading || !fileName}
          data-testid="doc-upload-submit"
          className="h-11 gap-2 rounded-[12px] bg-[#0C5FFC] px-5 font-medium text-white hover:bg-[#0A54E0]"
        >
          <Upload className="h-4 w-4" aria-hidden />
          {uploading ? "Uploading…" : "Upload"}
        </Button>
      </form>

      <section aria-labelledby="docs-list-heading" className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
            <FileText className="h-4 w-4" aria-hidden />
          </span>
          <h2 id="docs-list-heading" className="text-lg font-semibold text-[#0F172A]">
            Your documents
          </h2>
        </div>

        {docs.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#D7DEEA] bg-white p-6 text-sm text-[#64748B]">
            No documents yet. Upload an ID or insurance card, or wait for your care team to share
            results.
          </p>
        ) : (
          <ul
            className="overflow-hidden rounded-2xl border border-[#E6EAF2] bg-white shadow-[0_12px_36px_-24px_rgba(15,23,42,0.45)]"
            data-testid="documents-list"
          >
            {docs.map((doc, index) => {
              const badge = scanBadge(doc.scanStatus);
              const block = documentBlockReason(doc);
              return (
                <li
                  key={doc.id}
                  className={cn(
                    "flex flex-wrap items-center gap-4 px-4 py-4 sm:flex-nowrap sm:px-5",
                    index > 0 && "border-t border-[#EEF2F7]",
                  )}
                  data-testid="document-row"
                  data-category={doc.category}
                  data-scan={doc.scanStatus}
                >
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8F1FF] text-[#0C5FFC]">
                    {categoryIcon(doc.category)}
                  </span>

                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold text-black">{categoryLabel(doc.category)}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <span>
                        {formatWhen(doc.createdAt)} · {formatSize(doc.sizeBytes)}
                        {doc.sharedWithPatient ? " · Shared by care team" : ""}
                      </span>
                      {badge ? (
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wide ring-1 ring-inset",
                            badge.className,
                          )}
                        >
                          {badge.label}
                        </span>
                      ) : null}
                    </p>
                    {block ? (
                      <p className="mt-1 text-xs text-amber-800" data-testid="doc-block-reason">
                        {block}
                      </p>
                    ) : null}
                  </div>

                  <div className="ml-auto flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!canOpenDocument(doc)}
                      data-testid="doc-view"
                      className="h-9 gap-1.5 rounded-[10px] border-[#E2E8F0] text-[#0C5FFC]"
                      onClick={() =>
                        setViewer({
                          id: doc.id,
                          mimeType: doc.mimeType,
                          title: categoryLabel(doc.category),
                        })
                      }
                    >
                      <Eye className="h-4 w-4" aria-hidden />
                      View
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!canOpenDocument(doc)}
                      data-testid="doc-download"
                      className="h-9 gap-1.5 rounded-[10px] border-[#E2E8F0] text-[#0C5FFC]"
                      onClick={() => void onDownload(doc)}
                    >
                      <Download className="h-4 w-4" aria-hidden />
                      Download
                    </Button>
                  </div>
                </li>
              );
            })}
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
