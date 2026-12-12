// Mirrors the backend's DocumentSummary.
export type DocumentStatus = "uploaded" | "processing" | "ready" | "failed";

export type VersionStatus = DocumentStatus | "superseded";

// The newest version while it isn't the active one yet: being processed, or failed.
export type PendingVersion = {
  versionNumber: number;
  status: VersionStatus;
  failureReason: string | null;
};

export type DocumentSummary = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  failureReason: string | null;
  versionCount: number;
  activeVersionNumber: number | null;
  pendingVersion: PendingVersion | null;
  pageCount: number | null;
  summary: string | null;
  suggestedQuestions: string[];
  createdAt: string;
  updatedAt: string;
};

// What the in-app preview needs. A PDF opens in the viewer, scrolled to `page`. Other formats
// have no pages to show: the preview names the cited place and shows the cited passage.
export type PreviewTarget = {
  documentId: string;
  name: string;
  mimeType: string;
  page?: number;
  location?: string;
  excerpt?: string;
};
