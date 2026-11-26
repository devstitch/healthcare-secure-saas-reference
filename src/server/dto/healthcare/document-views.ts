import "server-only";

type DocRow = {
  id: string;
  category: string;
  mimeType: string;
  sizeBytes: number;
  scanStatus: string;
  sharedWithPatient: boolean;
  createdAt: Date;
  originalNameSanitised?: string;
};

export function toFrontDeskDocumentView(d: DocRow) {
  return {
    id: d.id,
    category: d.category,
    mimeType: d.mimeType,
    sizeBytes: d.sizeBytes,
    scanStatus: d.scanStatus,
    createdAt: d.createdAt.toISOString(),
  };
}

export function toClinicianDocumentView(d: DocRow) {
  return {
    id: d.id,
    category: d.category,
    mimeType: d.mimeType,
    sizeBytes: d.sizeBytes,
    scanStatus: d.scanStatus,
    sharedWithPatient: d.sharedWithPatient,
    createdAt: d.createdAt.toISOString(),
  };
}

export function toPatientDocumentView(d: DocRow) {
  return {
    id: d.id,
    category: d.category,
    mimeType: d.mimeType,
    sizeBytes: d.sizeBytes,
    scanStatus: d.scanStatus,
    sharedWithPatient: d.sharedWithPatient,
    createdAt: d.createdAt.toISOString(),
  };
}
