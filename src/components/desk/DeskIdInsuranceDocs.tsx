"use client";

import { useRouter } from "next/navigation";
import { ChevronDown, FileUp, Upload } from "lucide-react";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/client/api";
import {
  FRONT_DESK_DOC_CATEGORIES,
  FRONT_DESK_UPLOAD_CATEGORIES,
  getClinicalDocumentDownloadUrl,
  uploadPatientDocument,
  type FrontDeskUploadCategory,
  type PatientDocumentView,
} from "@/client/api/healthcare";
import { DocumentViewer } from "@/components/documents/DocumentViewer";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { canOpenDocument } from "@/lib/document-access";
import { cn } from "@/lib/utils";

type Props = {
  patientId: string;
  initial: PatientDocumentView[];
};

function categoryLabel(category: string): string {
  return (
    FRONT_DESK_UPLOAD_CATEGORIES.find((c) => c.value === category)?.label ??
    category.replaceAll("_", " ")
  );
}

const fieldClass =
  "h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C5FFC]";

/**
 * Front-desk documents: ID_CARD / INSURANCE_CARD only (H22 / HC-05 / HC-06).
 * Extra categories from a bad payload are dropped and never rendered.
 */
export function DeskIdInsuranceDocs({ patientId, initial }: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const filteredInitial = useMemo(
    () => initial.filter((d) => FRONT_DESK_DOC_CATEGORIES.has(d.category)),
    [initial],
  );
  const [docs, setDocs] = useState(filteredInitial);
  const [category, setCategory] = useState<FrontDeskUploadCategory>("ID_CARD");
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
      if (FRONT_DESK_DOC_CATEGORIES.has(created.category)) {
        setDocs((prev) => [created, ...prev]);
      }
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 413 || err.code === "PAYLOAD_TOO_LARGE") {
          setError("That file is too large. Use a file under 20 MB.");
        } else if (err.status === 415 || err.code === "UNSUPPORTED_MEDIA") {
          setError("That file type is not supported. Use a PDF or common image format.");
        } else if (err.status === 403) {
          setError("That document category is not allowed for front desk.");
        } else {
          setError("Could not upload the document.");
        }
      } else {
        setError("Could not upload the document.");
      }
    } finally {
      setUploading(false);
    }
  }

  async function onDownload(doc: PatientDocumentView) {
    try {
      if (!canOpenDocument(doc)) return;
      const res = await getClinicalDocumentDownloadUrl(doc.id);
      window.location.assign(res.url);
    } catch {
      setError("Could not download the document.");
    }
  }

  return (
    <div className="space-y-5" data-testid="desk-id-insurance-docs">
      <form
        onSubmit={onUpload}
        className="space-y-4 rounded-2xl border border-[#E6EAF2] bg-white p-4 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)] sm:p-5"
        data-testid="desk-doc-upload-form"
      >
        <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
          <FileUp className="h-4 w-4 text-[#0C5FFC]" aria-hidden />
          Upload ID or insurance card
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="desk-doc-category" className="text-[0.75rem] font-medium text-[#64748B]">
              Category
            </Label>
            <div className="relative">
              <select
                id="desk-doc-category"
                data-testid="desk-doc-category"
                className={cn(fieldClass, "appearance-none pr-10")}
                value={category}
                onChange={(e) => setCategory(e.target.value as FrontDeskUploadCategory)}
              >
                {FRONT_DESK_UPLOAD_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                aria-hidden
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="desk-doc-file" className="text-[0.75rem] font-medium text-[#64748B]">
              File
            </Label>
            <input
              id="desk-doc-file"
              ref={fileRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              data-testid="desk-doc-file"
              className="block w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] file:mr-3 file:rounded-md file:border-0 file:bg-[#E8F1FF] file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-[#0C5FFC]"
            />
          </div>
        </div>
        {error ? (
          <Alert variant="destructive" data-testid="desk-doc-error">
            {error}
          </Alert>
        ) : null}
        <Button
          type="submit"
          disabled={uploading}
          data-testid="desk-doc-upload"
          className="h-10 gap-2 rounded-[10px] bg-[#0C5FFC] px-4 font-medium text-white hover:bg-[#0A54E0]"
        >
          <Upload className="h-4 w-4" aria-hidden />
          {uploading ? "Uploading…" : "Upload"}
        </Button>
      </form>

      <ul className="space-y-3" data-testid="desk-docs-list">
        {docs.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white px-5 py-10 text-center text-sm text-[#64748B]">
            No ID or insurance documents on file.
          </li>
        ) : (
          docs.map((doc) => (
            <li
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6EAF2] bg-white px-5 py-4 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.35)]"
              data-testid="desk-doc-row"
              data-category={doc.category}
            >
              <div className="text-sm">
                <p className="font-semibold text-[#0F172A]">{categoryLabel(doc.category)}</p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {doc.scanStatus.replaceAll("_", " ")}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!canOpenDocument(doc)}
                  data-testid="desk-doc-view"
                  className="h-9 rounded-[10px] border-[#E2E8F0]"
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
                  data-testid="desk-doc-download"
                  className="h-9 rounded-[10px] border-[#E2E8F0]"
                  onClick={() => void onDownload(doc)}
                >
                  Download
                </Button>
              </div>
            </li>
          ))
        )}
      </ul>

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
