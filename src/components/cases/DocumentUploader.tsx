"use client";

import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { ApiError } from "@/client/api";
import { uploadCaseDocumentWithProgress } from "@/client/api/upload";
import {
  ACCEPT_ATTR,
  MAX_DOCS_PER_CASE,
  uploadErrorMessage,
  validateUploadFile,
} from "@/components/cases/document-upload";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { DocumentMeta } from "@/shared/types/dto";

export type DocumentUploaderHandle = {
  openFilePicker: () => void;
};

type DocumentUploaderProps = {
  caseId: string;
  documentCount: number;
  onUploaded: (doc: DocumentMeta) => void;
};

export const DocumentUploader = forwardRef<DocumentUploaderHandle, DocumentUploaderProps>(
  function DocumentUploader({ caseId, documentCount, onUploaded }, ref) {
    const inputRef = useRef<HTMLInputElement>(null);
    const abortRef = useRef<AbortController | null>(null);
    const [dragOver, setDragOver] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [progress, setProgress] = useState<number | null>(null);
    const [uploading, setUploading] = useState(false);

    useImperativeHandle(ref, () => ({
      openFilePicker: () => inputRef.current?.click(),
    }));

    const atLimit = documentCount >= MAX_DOCS_PER_CASE;

    const startUpload = useCallback(
      async (file: File) => {
        setError(null);
        const check = validateUploadFile(file, documentCount);
        if (!check.ok) {
          setError(check.message);
          return;
        }

        const controller = new AbortController();
        abortRef.current = controller;
        setUploading(true);
        setProgress(0);

        try {
          const doc = await uploadCaseDocumentWithProgress(caseId, file, file.name, {
            signal: controller.signal,
            onProgress: setProgress,
          });
          onUploaded(doc);
          setProgress(null);
        } catch (err: unknown) {
          if (err instanceof ApiError && err.message === "Upload cancelled") {
            setProgress(null);
            return;
          }
          if (err instanceof ApiError) {
            setError(uploadErrorMessage(err.status, err.code));
          } else {
            setError(uploadErrorMessage(500));
          }
          setProgress(null);
        } finally {
          setUploading(false);
          abortRef.current = null;
        }
      },
      [caseId, documentCount, onUploaded],
    );

    function onPick(files: FileList | null) {
      const file = files?.[0];
      if (!file) return;
      void startUpload(file);
    }

    function onDrop(event: DragEvent<HTMLDivElement>) {
      event.preventDefault();
      setDragOver(false);
      if (uploading || atLimit) return;
      onPick(event.dataTransfer.files);
    }

    function cancelUpload() {
      abortRef.current?.abort();
    }

    return (
      <section
        aria-labelledby="upload-heading"
        className="space-y-3"
        data-testid="document-uploader"
      >
        <h2 id="upload-heading" className="text-lg font-semibold">
          Upload document
        </h2>
        <p className="text-sm text-muted-foreground">
          PDF, JPG or PNG · max 10 MB · up to {MAX_DOCS_PER_CASE} files per case
        </p>

        {error ? (
          <Alert variant="destructive" data-testid="upload-error">
            {error}
          </Alert>
        ) : null}

        <div
          role="button"
          tabIndex={0}
          data-testid="upload-dropzone"
          className={`rounded-lg border border-dashed px-4 py-8 text-center text-sm transition-colors ${
            dragOver ? "border-primary bg-primary/5" : "border-border"
          } ${atLimit || uploading ? "opacity-60" : "cursor-pointer"}`}
          onDragEnter={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => {
            if (!uploading && !atLimit) inputRef.current?.click();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (!uploading && !atLimit) inputRef.current?.click();
            }
          }}
        >
          {atLimit
            ? "Document limit reached"
            : uploading
              ? "Uploading…"
              : "Drag and drop a file here, or click to choose"}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTR}
          className="sr-only"
          aria-label="Upload document"
          data-testid="case-upload-input"
          disabled={uploading || atLimit}
          onChange={(e) => {
            onPick(e.target.files);
            e.target.value = "";
          }}
        />

        {progress !== null ? (
          <div className="space-y-2" data-testid="upload-progress">
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-secondary"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full bg-primary transition-[width]"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">{progress}%</p>
              <Button type="button" size="sm" variant="outline" onClick={cancelUpload}>
                Cancel upload
              </Button>
            </div>
          </div>
        ) : null}
      </section>
    );
  },
);
