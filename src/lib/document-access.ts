/** Whether view/download may be offered for this document (H25 / HC-27). */
export function canOpenDocument(doc: {
  scanStatus: string;
  integrityFailed?: boolean;
}): boolean {
  if (doc.integrityFailed) return false;
  if (doc.scanStatus === "INFECTED") return false;
  return doc.scanStatus === "CLEAN";
}

/** User-facing block reason; null when openable. */
export function documentBlockReason(doc: {
  scanStatus: string;
  integrityFailed?: boolean;
}): string | null {
  if (doc.integrityFailed || doc.scanStatus === "INFECTED") {
    return "This document failed an integrity check and cannot be opened.";
  }
  if (doc.scanStatus === "PENDING") {
    return "Scan pending — viewing and download are unavailable until the scan completes.";
  }
  if (doc.scanStatus !== "CLEAN") {
    return "This document is not available to view or download.";
  }
  return null;
}
