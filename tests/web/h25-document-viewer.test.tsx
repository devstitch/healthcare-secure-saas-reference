import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PatientChart, type ClinicianChart } from "@/components/care/PatientChart";
import { DocumentViewer } from "@/components/documents/DocumentViewer";
import { __setQueryClientForTests, createAppQueryClient } from "@/client/api";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh,
    prefetch: vi.fn(),
  }),
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const cleanDocId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
const pendingDocId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2";
const failedDocId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3";

function chart(overrides: Partial<ClinicianChart> = {}): ClinicianChart {
  return {
    patient: {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      mrn: "MRN-TEST-000001",
      legalName: "Patient A",
      dateOfBirth: "1990-01-15",
      phone: null,
      email: null,
      address: null,
      insuranceMemberIdLast4: null,
      status: "ACTIVE",
      version: 1,
    },
    appointments: [],
    intakes: [],
    documents: [
      {
        id: cleanDocId,
        category: "LAB_RESULT",
        mimeType: "application/pdf",
        sizeBytes: 100,
        scanStatus: "CLEAN",
        sharedWithPatient: false,
        createdAt: "2026-01-10T00:00:00.000Z",
      },
      {
        id: pendingDocId,
        category: "REFERRAL",
        mimeType: "application/pdf",
        sizeBytes: 100,
        scanStatus: "PENDING",
        sharedWithPatient: false,
        createdAt: "2026-01-11T00:00:00.000Z",
      },
      {
        id: failedDocId,
        category: "IMAGING_REPORT",
        mimeType: "application/pdf",
        sizeBytes: 100,
        scanStatus: "CLEAN",
        sharedWithPatient: false,
        createdAt: "2026-01-12T00:00:00.000Z",
        integrityFailed: true,
      },
    ],
    notes: [],
    emergency: false,
    ...overrides,
  };
}

describe("H25 document viewer, download & share", () => {
  beforeEach(() => {
    refresh.mockReset();
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H25-T1 (HC-27) view and download call different endpoints; each opens a fresh URL", async () => {
    const user = userEvent.setup();
    const viewUrl = "https://signed.example.test/view?t=1";
    const downloadUrl = "https://signed.example.test/download?t=2";
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/view-url")) {
        return jsonResponse(200, { url: viewUrl, expiresInSeconds: 60 });
      }
      if (url.includes("/download-url")) {
        return jsonResponse(200, { url: downloadUrl, expiresInSeconds: 60 });
      }
      return jsonResponse(404, { error: { code: "NOT_FOUND", message: "x", requestId: "r" } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });

    render(<PatientChart chart={chart()} />);
    await user.click(screen.getByTestId("chart-tab-documents"));

    const rows = screen.getAllByTestId("chart-document-row");
    const cleanRow = rows.find((r) => r.getAttribute("data-scan") === "CLEAN" && r.getAttribute("data-integrity-failed") === "false");
    expect(cleanRow).toBeTruthy();

    await user.click(within(cleanRow!).getByTestId("doc-view"));
    await waitFor(() => expect(screen.getByTestId("viewer-iframe")).toBeInTheDocument());
    expect(screen.getByTestId("viewer-iframe")).toHaveAttribute("src", viewUrl);

    const viewCalls = fetchMock.mock.calls.filter((c) => String(c[0]).includes("/view-url"));
    expect(viewCalls.length).toBeGreaterThanOrEqual(1);
    expect(viewCalls.some((c) => String(c[0]).includes(`/documents/${cleanDocId}/view-url`))).toBe(
      true,
    );

    await user.click(screen.getByTestId("viewer-close"));
    await waitFor(() => expect(screen.queryByTestId("document-viewer")).toBeNull());

    await user.click(within(cleanRow!).getByTestId("doc-download"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const downloadCalls = fetchMock.mock.calls.filter((c) =>
      String(c[0]).includes("/download-url"),
    );
    expect(downloadCalls.some((c) => String(c[0]).includes(`/documents/${cleanDocId}/download-url`))).toBe(
      true,
    );
    await waitFor(() => expect(assign).toHaveBeenCalledWith(downloadUrl));
  });

  it("H25-T2 iframe has no allow-scripts; URL not in DOM after close", async () => {
    const user = userEvent.setup();
    const signed = "https://signed.example.test/view-secret-token";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(200, { url: signed, expiresInSeconds: 60 })),
    );

    render(
      <DocumentViewer
        open
        documentId={cleanDocId}
        mimeType="application/pdf"
        title="Lab"
        onClose={() => undefined}
      />,
    );

    await waitFor(() => expect(screen.getByTestId("viewer-iframe")).toBeInTheDocument());
    const iframe = screen.getByTestId("viewer-iframe");
    expect(iframe.getAttribute("sandbox")).toBe("");
    expect(iframe.getAttribute("sandbox")).not.toMatch(/allow-scripts/);
    // Dialog portals to document.body — assert on the iframe, not render container HTML.
    expect(iframe.getAttribute("src")).toBe(signed);
    expect(document.body.innerHTML).toContain(signed);

    cleanup();
    const closed = render(
      <DocumentViewer
        open={false}
        documentId={cleanDocId}
        mimeType="application/pdf"
        title="Lab"
        onClose={() => undefined}
      />,
    );
    expect(document.body.innerHTML).not.toContain(signed);
    expect(closed.queryByTestId("viewer-iframe")).toBeNull();
    expect(closed.queryByTestId("document-viewer")).toBeNull();
  });

  it("H25-T3 share requires confirmation and updates the list badge", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, { id: cleanDocId, sharedWithPatient: true }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<PatientChart chart={chart()} />);
    await user.click(screen.getByTestId("chart-tab-documents"));

    const cleanRow = screen
      .getAllByTestId("chart-document-row")
      .find((r) => r.getAttribute("data-integrity-failed") === "false" && r.getAttribute("data-scan") === "CLEAN");
    expect(within(cleanRow!).queryByTestId("shared-badge")).toBeNull();

    await user.click(within(cleanRow!).getByTestId("doc-share"));
    expect(screen.getByTestId("share-confirm-dialog")).toHaveTextContent(/patient will be able to view/i);

    await user.click(screen.getByTestId("share-confirm"));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some((c) => String(c[0]).includes(`/documents/${cleanDocId}/share`))).toBe(
        true,
      ),
    );
    await waitFor(() =>
      expect(within(cleanRow!).getByTestId("shared-badge")).toHaveTextContent(/Shared with patient/),
    );
  });

  it("H25-T4 pending/integrity-failed documents cannot be opened", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<PatientChart chart={chart()} />);
    await user.click(screen.getByTestId("chart-tab-documents"));

    const rows = screen.getAllByTestId("chart-document-row");
    const pending = rows.find((r) => r.getAttribute("data-scan") === "PENDING");
    const failed = rows.find((r) => r.getAttribute("data-integrity-failed") === "true");
    expect(pending).toBeTruthy();
    expect(failed).toBeTruthy();

    expect(within(pending!).getByTestId("doc-view")).toBeDisabled();
    expect(within(pending!).getByTestId("doc-download")).toBeDisabled();
    expect(within(pending!).getByTestId("doc-block-reason")).toHaveTextContent(/Scan pending/i);

    expect(within(failed!).getByTestId("doc-view")).toBeDisabled();
    expect(within(failed!).getByTestId("doc-download")).toBeDisabled();
    expect(within(failed!).getByTestId("doc-block-reason")).toHaveTextContent(/integrity check/i);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
