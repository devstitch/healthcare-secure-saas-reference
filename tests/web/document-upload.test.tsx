import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CaseDetailClient } from "@/components/cases/CaseDetailClient";
import { DocumentList } from "@/components/cases/DocumentList";
import { DocumentUploader } from "@/components/cases/DocumentUploader";
import {
  MAX_UPLOAD_BYTES,
  UPLOAD_MSG,
  validateUploadFile,
} from "@/components/cases/document-upload";
import { mockCustomerCase } from "@/mocks/fixtures";
import type { DocumentMeta } from "@/shared/types/dto";

const uploadMock = vi.fn();

vi.mock("@/client/api/upload", () => ({
  uploadCaseDocumentWithProgress: (...args: unknown[]) => uploadMock(...args),
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeFile(name: string, size: number, type: string): File {
  const buf = new Uint8Array(Math.min(size, 1024));
  const file = new File([buf], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("H11 document upload", () => {
  beforeEach(() => {
    uploadMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("H11-T1 11 MB file rejected client-side without a request", async () => {
    const user = userEvent.setup();
    const onUploaded = vi.fn();
    render(
      <DocumentUploader caseId={mockCustomerCase.id} documentCount={0} onUploaded={onUploaded} />,
    );

    const big = makeFile("big.pdf", MAX_UPLOAD_BYTES + 1, "application/pdf");
    const input = screen.getByTestId("case-upload-input");
    await user.upload(input, big);

    expect(await screen.findByTestId("upload-error")).toHaveTextContent(UPLOAD_MSG.tooLargeClient);
    expect(uploadMock).not.toHaveBeenCalled();
    expect(onUploaded).not.toHaveBeenCalled();

    // Unit check mirrors the same rule
    expect(validateUploadFile(big, 0)).toEqual({
      ok: false,
      message: UPLOAD_MSG.tooLargeClient,
    });
  });

  it("H11-T2 .exe file rejected client-side; renamed .exe that passes client check → server 415 shown correctly (MSW)", async () => {
    const user = userEvent.setup();
    const onUploaded = vi.fn();

    // accept= filters .exe in the picker — assert the shared client check rejects it.
    const exe = makeFile("malware.exe", 1024, "application/octet-stream");
    expect(validateUploadFile(exe, 0)).toEqual({ ok: false, message: UPLOAD_MSG.badType });

    const { ApiError } = await import("@/client/api");
    uploadMock.mockRejectedValueOnce(
      new ApiError(415, "UNSUPPORTED_MEDIA", "Unsupported type", "u415"),
    );

    render(
      <DocumentUploader caseId={mockCustomerCase.id} documentCount={0} onUploaded={onUploaded} />,
    );
    // Passes client checks (pdf extension + mime) but server rejects (magic bytes / renamed exe)
    const disguised = makeFile("evil.pdf", 2048, "application/pdf");
    await user.upload(screen.getByTestId("case-upload-input"), disguised);

    expect(await screen.findByTestId("upload-error")).toHaveTextContent(UPLOAD_MSG.badType);
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it("H11-T3 413/415/409 messages exactly as specified", async () => {
    const user = userEvent.setup();
    const { ApiError } = await import("@/client/api");
    const cases: { status: number; code: string; expected: string }[] = [
      { status: 413, code: "PAYLOAD_TOO_LARGE", expected: UPLOAD_MSG.tooLargeServer },
      { status: 415, code: "UNSUPPORTED_MEDIA", expected: UPLOAD_MSG.badType },
      { status: 409, code: "INVALID_TRANSITION", expected: UPLOAD_MSG.tooMany },
    ];

    for (const row of cases) {
      uploadMock.mockReset();
      uploadMock.mockRejectedValueOnce(
        new ApiError(row.status, row.code, "server", "e"),
      );
      const { unmount } = render(
        <DocumentUploader
          caseId={mockCustomerCase.id}
          documentCount={0}
          onUploaded={() => undefined}
        />,
      );
      await user.upload(
        screen.getByTestId("case-upload-input"),
        makeFile("doc.pdf", 1000, "application/pdf"),
      );
      expect(await screen.findByTestId("upload-error")).toHaveTextContent(row.expected);
      unmount();
    }
  });

  it("H11-T4 displayed filename comes from the server response, not the local file name", async () => {
    const user = userEvent.setup();
    const serverDoc: DocumentMeta = {
      id: "9b2e0000-0000-4000-8000-000000000009",
      name: "sanitised-id.pdf",
      sizeBytes: 4000,
      scanStatus: "PENDING",
    };
    uploadMock.mockResolvedValueOnce(serverDoc);

    function Harness(): ReactElement {
      const [list, setList] = useState<DocumentMeta[]>([]);
      return (
        <>
          <DocumentUploader
            caseId={mockCustomerCase.id}
            documentCount={list.length}
            onUploaded={(d) => setList((prev) => [...prev, d])}
          />
          <DocumentList documents={list} />
        </>
      );
    }
    render(<Harness />);

    await user.upload(
      screen.getByTestId("case-upload-input"),
      makeFile("My Raw Name!!!.PDF", 4000, "application/pdf"),
    );

    await waitFor(() => {
      expect(screen.getByTestId("document-name")).toHaveTextContent("sanitised-id.pdf");
    });
    expect(screen.queryByText("My Raw Name!!!.PDF")).not.toBeInTheDocument();
  });

  it("H11-T5 no <img>/<iframe>/<object> preview of uploaded documents anywhere (DOM assertion)", () => {
    const { container } = render(
      <DocumentList
        documents={[
          {
            id: "d1",
            name: "photo.png",
            sizeBytes: 1200,
            scanStatus: "CLEAN",
          },
        ]}
      />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("iframe")).toBeNull();
    expect(container.querySelector("object")).toBeNull();
    expect(container.querySelector("embed")).toBeNull();
    expect(screen.getByTestId("document-scan-status")).toHaveTextContent("Ready");
  });

  it("H11-T6 uploader hidden when \"upload\" not allowed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(200, {
          ...mockCustomerCase,
          allowedActions: ["update", "submit"],
          documents: [],
        }),
      ),
    );

    render(<CaseDetailClient caseId={mockCustomerCase.id} />);
    expect(await screen.findByTestId("case-summary")).toBeInTheDocument();
    expect(screen.queryByTestId("document-uploader")).not.toBeInTheDocument();
    expect(screen.queryByTestId("case-upload-input")).not.toBeInTheDocument();
  });
});
