import type { DOCUMENT_STATUSES } from '@shared/config/constants';

export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

// What the client sees. No storage key, no checksum, no owner id.
export type DocumentSummary = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  failureReason: string | null;
  createdAt: string;
};

export type NewDocument = {
  id: string;
  userId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  storageKey: string;
};

export type UploadedFile = {
  buffer: Buffer;
  originalName: string;
  sizeBytes: number;
};

export type UploadOwner = { userId: string; userCode: string };
