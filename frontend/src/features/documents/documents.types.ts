// Mirrors the backend's DocumentSummary.
export type DocumentStatus = "uploaded" | "processing" | "ready" | "failed";

export type DocumentSummary = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  failureReason: string | null;
  createdAt: string;
};
