import type { Readable } from 'node:stream';
import type { DOCUMENT_STATUSES, VERSION_STATUSES } from '@shared/config/constants';

export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];
export type VersionStatus = (typeof VERSION_STATUSES)[number];

export type PendingVersion = {
  versionNumber: number;
  status: VersionStatus;
  failureReason: string | null;
};

// What the client sees. No storage keys, no checksums, no owner id.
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

export type VersionSummary = {
  versionNumber: number;
  fileName: string;
  sizeBytes: number;
  status: VersionStatus;
  failureReason: string | null;
  pageCount: number | null;
  active: boolean;
  createdAt: string;
};

export type DocumentDetail = DocumentSummary & { versions: VersionSummary[] };

export type NewDocument = {
  id: string;
  userId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
};

export type NewVersion = {
  id: string;
  documentId: string;
  userId: string;
  versionNumber: number;
  fileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
};

export type UploadedFile = {
  buffer: Buffer;
  originalName: string;
  sizeBytes: number;
};

export type UploadOwner = { userId: string; userCode: string };

// The original file, streamed to its owner. Never cached or written to disk on the server.
export type DocumentFileStream = {
  name: string;
  mimeType: string;
  contentLength: number | undefined;
  body: Readable;
};

// What ingestion needs to process one version.
export type VersionForProcessing = {
  userId: string;
  documentId: string;
  versionId: string;
  versionNumber: number;
  documentName: string;
  storageKey: string;
  mimeType: string;
  status: VersionStatus;
};

export type ActivationInput = {
  userId: string;
  documentId: string;
  versionId: string;
  // null for files without pages (Word, spreadsheets, slides, text).
  pageCount: number | null;
  summary: string | null;
  suggestedQuestions: string[];
};
