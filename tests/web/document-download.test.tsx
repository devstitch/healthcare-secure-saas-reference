import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentList } from "@/components/cases/DocumentList";
import { DOWNLOAD_MSG } from "@/components/cases/document-download";
import type { DocumentMeta } from "@/shared/types/dto";

const CLEAN_DOC: DocumentMeta = {
  id: "9b2e0000-0000-4000-8000-000000000009",
  name: "id-scan.pdf",
  sizeBytes: 182034,
  scanStatus: "CLEAN",
};

const PENDING_DOC: DocumentMeta = {
  id: "9b2e0000-0000-4000-8000-000000000010",
  name: "pending.pdf",
  sizeBytes: 1000,
  scanStatus: "PENDING",
};

const SIGNED_URL_A = "https://storage.example.test/signed?X-Amz-Expires=60&token=aaa";
const SIGNED_URL_B = "https://storage.example.test/signed?X-Amz-Expires=60&token=bbb";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("H12 document download", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("H12-T1 each click requests a fresh URL (two clicks → two API calls)", async () => {
    const user = userEvent.setup();
    const assignUrl = vi.fn();
    let n = 0;
    const fetchMock = vi.fn(async () => {
      n += 1;
      return jsonResponse(200, {
        url: n === 1 ? SIGNED_URL_A : SIGNED_URL_B,
        expiresInSeconds: 60,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <DocumentList documents={[CLEAN_DOC]} canDownload assignUrl={assignUrl} />,
    );

    const btn = screen.getByTestId("document-download");
    await user.click(btn);
    await waitFor(() => expect(assignUrl).toHaveBeenCalledTimes(1));
    expect(assignUrl).toHaveBeenLastCalledWith(SIGNED_URL_A);

    await user.click(btn);
    await waitFor(() => expect(assignUrl).toHaveBeenCalledTimes(2));
    expect(assignUrl).toHaveBeenLastCalledWith(SIGNED_URL_B);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("H12-T2 URL never appears in the DOM, title, storage or console", async () => {
    const user = userEvent.setup();
    const assignUrl = vi.fn();
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const consoleInfo = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const consoleDebug = vi.spyOn(console, "debug").mockImplementation(() => undefined);
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const titleBefore = document.title;

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(200, { url: SIGNED_URL_A, expiresInSeconds: 60 }),
      ),
    );

    const { container } = render(
      <DocumentList documents={[CLEAN_DOC]} canDownload assignUrl={assignUrl} />,
    );

    await user.click(screen.getByTestId("document-download"));
    await waitFor(() => expect(assignUrl).toHaveBeenCalledWith(SIGNED_URL_A));

    expect(container.textContent).not.toContain(SIGNED_URL_A);
    expect(container.innerHTML).not.toContain(SIGNED_URL_A);
    expect(document.title).toBe(titleBefore);
    expect(document.title).not.toContain("signed");

    for (const spy of [consoleSpy, consoleInfo, consoleDebug, consoleWarn, consoleError]) {
      for (const call of spy.mock.calls) {
        expect(JSON.stringify(call)).not.toContain(SIGNED_URL_A);
      }
    }
    expect(setItem).not.toHaveBeenCalled();
  });

  it("H12-T3 button disabled for PENDING documents", () => {
    render(
      <DocumentList documents={[PENDING_DOC]} canDownload assignUrl={vi.fn()} />,
    );
    const btn = screen.getByTestId("document-download");
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("title", DOWNLOAD_MSG.pendingTooltip);
  });

  it("H12-T4 404 shows generic error (AC-03 UI)", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(404, {
          error: { code: "NOT_FOUND", message: "Resource not found", requestId: "d404" },
        }),
      ),
    );

    render(
      <DocumentList documents={[CLEAN_DOC]} canDownload assignUrl={vi.fn()} />,
    );

    await user.click(screen.getByTestId("document-download"));
    expect(await screen.findByTestId("download-error")).toHaveTextContent(
      DOWNLOAD_MSG.generic,
    );
    expect(screen.queryByText(/not found/i)).not.toBeInTheDocument();
  });

  it("H12-T5 admin without break-glass sees no download button", () => {
    render(
      <DocumentList
        documents={[CLEAN_DOC]}
        canDownload={false}
        assignUrl={vi.fn()}
      />,
    );
    expect(screen.getByTestId("document-list")).toBeInTheDocument();
    expect(screen.queryByTestId("document-download")).not.toBeInTheDocument();
  });
});
