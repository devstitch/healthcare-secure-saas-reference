import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccessReportPanel } from "@/components/portal/AccessReportPanel";
import { DocumentsPanel } from "@/components/portal/DocumentsPanel";
import type { AccessReportRow, PatientDocumentView } from "@/client/api/healthcare";
import { PATIENT_UPLOAD_CATEGORIES } from "@/client/api/healthcare";
import { __setQueryClientForTests, createAppQueryClient } from "@/client/api";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const docs: PatientDocumentView[] = [
  {
    id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
    category: "ID_CARD",
    mimeType: "application/pdf",
    sizeBytes: 2048,
    scanStatus: "CLEAN",
    sharedWithPatient: false,
    createdAt: "2026-01-10T12:00:00.000Z",
  },
  {
    id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
    category: "LAB_RESULT",
    mimeType: "application/pdf",
    sizeBytes: 4096,
    scanStatus: "CLEAN",
    sharedWithPatient: true,
    createdAt: "2026-01-11T12:00:00.000Z",
  },
];

const accessRows: AccessReportRow[] = [
  {
    actorRole: "CLINICIAN",
    actorDisplayName: "Dr Test",
    action: "Viewed your chart",
    at: "2026-01-12T15:00:00.000Z",
  },
  {
    actorRole: "FRONT_DESK",
    actorDisplayName: "Desk One",
    action: "Downloaded a document",
    at: "2026-01-13T09:30:00.000Z",
  },
];

describe("H20 documents & access report", () => {
  beforeEach(() => {
    __setQueryClientForTests(createAppQueryClient());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __setQueryClientForTests(null);
  });

  it("H20-T1 (HC-04) list shows only DTO items; no category options beyond allowed ones", () => {
    render(
      <DocumentsPanel patientId="11111111-1111-4111-8111-111111111101" initial={docs} />,
    );

    const select = screen.getByTestId("doc-category") as HTMLSelectElement;
    const optionValues = Array.from(select.options).map((o) => o.value);
    expect(optionValues).toEqual(PATIENT_UPLOAD_CATEGORIES.map((c) => c.value));
    expect(optionValues).not.toContain("LAB_RESULT");
    expect(optionValues).not.toContain("REFERRAL");
    expect(optionValues).not.toContain("IMAGING_REPORT");

    const rows = screen.getAllByTestId("document-row");
    expect(rows).toHaveLength(2);
    const html = screen.getByTestId("documents-panel").innerHTML;
    expect(html).not.toMatch(/storageKey|sha256|originalName/i);
    expect(within(rows[0]!).getByText(/id card/i)).toBeInTheDocument();
    expect(within(rows[1]!).getByText(/shared by care team/i)).toBeInTheDocument();
  });

  it("H20-T2 (HC-26) access report shows rows from the API and no content/IDs", () => {
    render(<AccessReportPanel initial={accessRows} />);

    expect(screen.getByTestId("access-report-explainer")).toBeInTheDocument();
    const rows = screen.getAllByTestId("access-report-row");
    expect(rows).toHaveLength(2);
    expect(screen.getByText("Dr Test")).toBeInTheDocument();
    expect(screen.getByText("Viewed your chart")).toBeInTheDocument();
    expect(screen.getByText("Downloaded a document")).toBeInTheDocument();

    const panel = screen.getByTestId("access-report-panel").textContent ?? "";
    expect(panel).not.toMatch(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
    );
    expect(panel).not.toMatch(/PHI_VIEWED|DOCUMENT_DOWNLOADED|resourceId|patientId/i);
    expect(panel).not.toMatch(/MRN-TEST|PHI-CANARY/i);
  });

  it("H20-T3 upload errors (413/415) shown with friendly messages", async () => {
    const user = userEvent.setup();
    const file = new File([new Uint8Array([1, 2, 3])], "card.pdf", {
      type: "application/pdf",
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(413, {
          error: { code: "PAYLOAD_TOO_LARGE", message: "too big", requestId: "r1" },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(415, {
          error: { code: "UNSUPPORTED_MEDIA", message: "bad type", requestId: "r2" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <DocumentsPanel patientId="11111111-1111-4111-8111-111111111101" initial={[]} />,
    );

    await user.upload(screen.getByTestId("doc-file"), file);
    await user.click(screen.getByTestId("doc-upload-submit"));
    await waitFor(() => {
      expect(screen.getByTestId("doc-upload-error")).toHaveTextContent(/too large/i);
    });

    await user.upload(screen.getByTestId("doc-file"), file);
    await user.click(screen.getByTestId("doc-upload-submit"));
    await waitFor(() => {
      expect(screen.getByTestId("doc-upload-error")).toHaveTextContent(/not supported/i);
    });
  });

  it("H20-T4 axe passes on both screens", async () => {
    const { container: docsContainer } = render(
      <DocumentsPanel patientId="11111111-1111-4111-8111-111111111101" initial={docs} />,
    );
    const docsResults = await axe.run(docsContainer);
    expect(docsResults.violations).toEqual([]);
    cleanup();

    const { container: accessContainer } = render(
      <AccessReportPanel initial={accessRows} />,
    );
    const accessResults = await axe.run(accessContainer);
    expect(accessResults.violations).toEqual([]);
  });
});
