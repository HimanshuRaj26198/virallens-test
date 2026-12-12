import { createHash, randomUUID } from 'node:crypto';
import { redactDocumentCitations } from '@modules/chat';
import { deleteAllJobsForUser, deleteJobsForDocument, insertJob } from '@modules/jobs';
import { deleteAllChunksForUser, deleteChunksForDocument } from '@modules/retrieval';
import { PAGINATION, UPLOAD_LIMITS } from '@shared/config/constants';
import { withTransaction } from '@shared/db/transaction';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnsupportedMediaTypeError,
} from '@shared/errors/app-error';
import type { Paginated, PaginationQuery } from '@shared/http/pagination';
import { logger } from '@shared/logger/logger';
import { buildUserFileKey, fileStorage } from '@shared/storage/file-storage';
import {
  DOCUMENT_FORMATS,
  detectDocumentFormat,
  type DocumentFormat,
} from '@utils/document-formats';
import { toDisplayFileName } from '@utils/file-name';
import {
  createVersion,
  deleteAllVersionsForUser,
  deleteVersionsForDocument,
  findPreviewFile,
  listStorageKeys,
  listVersions,
} from './document-versions.repository';
import {
  createDocument,
  deleteAllDocumentRecordsForUser,
  deleteDocumentRecord,
  findDocumentState,
  findDocumentSummary,
  listDocumentsForUser,
  newObjectId,
  reserveNextVersion,
} from './documents.repository';
import type {
  DocumentDetail,
  DocumentFileStream,
  DocumentSummary,
  UploadedFile,
  UploadOwner,
} from './documents.types';

const IN_PROGRESS = new Set(['uploaded', 'processing']);

const SUPPORTED_TYPES_TEXT =
  'PDF, Word (.docx, .doc), Excel (.xlsx, .xls), OpenDocument spreadsheets (.ods), CSV, TSV, PowerPoint (.pptx), text (.txt) and Markdown (.md)';

type CheckedUpload = UploadedFile & { format: DocumentFormat };

// The extension says what the file claims to be; its bytes must agree.
function checkUpload(file: UploadedFile | undefined): CheckedUpload {
  if (!file) throw new BadRequestError('Choose a file to upload.', 'FILE_REQUIRED');
  if (file.sizeBytes === 0) throw new BadRequestError('This file is empty.', 'EMPTY_FILE');
  const detected = detectDocumentFormat(
    file.originalName,
    file.buffer,
    UPLOAD_LIMITS.MAX_ARCHIVE_EXPANDED_BYTES,
  );
  if (detected.ok) return { ...file, format: detected.format };
  if (detected.reason === 'archive_too_large') {
    throw new UnsupportedMediaTypeError(
      'This file expands to far more data than a document should, so it was refused.',
      'ARCHIVE_TOO_LARGE',
    );
  }
  if (detected.reason === 'mismatch') {
    throw new UnsupportedMediaTypeError(
      "This file's contents don't match its type. Save it again in that format and re-upload it.",
      'FILE_TYPE_MISMATCH',
    );
  }
  throw new UnsupportedMediaTypeError(
    `This file type isn't supported. Upload ${SUPPORTED_TYPES_TEXT}.`,
    'UNSUPPORTED_FILE_TYPE',
  );
}

function documentNotFound(): NotFoundError {
  return new NotFoundError('Document not found.', 'DOCUMENT_NOT_FOUND');
}

type StoredUpload = {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sha256: string;
  sizeBytes: number;
};

// Stores the file under the owner's folder, then runs `record`. If recording fails, the stored
// object is removed so storage never holds a file the app doesn't know about.
async function storeThenRecord(
  owner: UploadOwner,
  documentId: string,
  file: CheckedUpload,
  record: (upload: StoredUpload) => Promise<void>,
): Promise<void> {
  // The stored name is a generated id with the format's own extension, never the user's name.
  const { mimeType, extensions } = DOCUMENT_FORMATS[file.format];
  const storageKey = buildUserFileKey(
    owner.userCode,
    'documents',
    documentId,
    `${randomUUID()}${extensions[0]}`,
  );
  await fileStorage.save({ key: storageKey, body: file.buffer, contentType: mimeType });
  try {
    await record({
      storageKey,
      mimeType,
      fileName: toDisplayFileName(file.originalName, UPLOAD_LIMITS.DISPLAY_NAME_MAX_LENGTH),
      sha256: createHash('sha256').update(file.buffer).digest('hex'),
      sizeBytes: file.sizeBytes,
    });
  } catch (error) {
    await fileStorage.delete(storageKey).catch((cleanupError: unknown) => {
      logger.error({ err: cleanupError, documentId }, 'Failed to remove orphaned upload');
    });
    throw error;
  }
}

async function requireSummary(userId: string, documentId: string): Promise<DocumentSummary> {
  const summary = await findDocumentSummary(userId, documentId);
  if (!summary) throw documentNotFound();
  return summary;
}

// A new document is version 1. The document, its version and its processing job are written
// in one transaction, so there is never a document that nothing will process.
export async function uploadDocument(
  owner: UploadOwner,
  uploaded: UploadedFile | undefined,
): Promise<DocumentSummary> {
  const file = checkUpload(uploaded);
  const documentId = newObjectId();
  const versionId = newObjectId();
  await storeThenRecord(owner, documentId, file, (upload) =>
    withTransaction(async () => {
      await createDocument({
        id: documentId,
        userId: owner.userId,
        name: upload.fileName,
        mimeType: upload.mimeType,
        sizeBytes: upload.sizeBytes,
      });
      await createVersion({
        id: versionId,
        documentId,
        userId: owner.userId,
        versionNumber: 1,
        ...upload,
      });
      await insertJob({ type: 'ingest_version', userId: owner.userId, documentId, versionId });
    }),
  );
  return requireSummary(owner.userId, documentId);
}

// The previous version keeps answering questions until this one is ready (see ingestion).
export async function uploadNewVersion(
  owner: UploadOwner,
  documentId: string,
  uploaded: UploadedFile | undefined,
): Promise<DocumentSummary> {
  const file = checkUpload(uploaded);
  const state = await findDocumentState(owner.userId, documentId);
  if (!state) throw documentNotFound();
  if (state.pendingVersion && IN_PROGRESS.has(state.pendingVersion.status)) {
    throw new ConflictError(
      'A new version of this document is still being processed. Try again when it is done.',
      'VERSION_IN_PROGRESS',
    );
  }
  const versionId = newObjectId();
  const versionNumber = state.versionCount + 1;
  await storeThenRecord(owner, documentId, file, (upload) =>
    withTransaction(async () => {
      const reserved = await reserveNextVersion(owner.userId, documentId, state.versionCount);
      if (!reserved) {
        throw new ConflictError(
          'This document just changed. Please try again.',
          'VERSION_CONFLICT',
        );
      }
      await createVersion({
        id: versionId,
        documentId,
        userId: owner.userId,
        versionNumber,
        ...upload,
      });
      await insertJob({ type: 'ingest_version', userId: owner.userId, documentId, versionId });
    }),
  );
  return requireSummary(owner.userId, documentId);
}

export async function listDocuments(
  userId: string,
  pagination: PaginationQuery,
): Promise<Paginated<DocumentSummary>> {
  const { items, total } = await listDocumentsForUser(userId, pagination);
  return { items, total, page: pagination.page, pageSize: pagination.pageSize };
}

export async function getDocumentDetail(
  userId: string,
  documentId: string,
): Promise<DocumentDetail> {
  const summary = await requireSummary(userId, documentId);
  return { ...summary, versions: await listVersions(userId, documentId) };
}

// The owner's original file, for the in-app preview. Another user's document is a 404.
export async function openDocumentFile(
  userId: string,
  documentId: string,
): Promise<DocumentFileStream> {
  const file = await findPreviewFile(userId, documentId);
  if (!file) throw documentNotFound();
  const { body, contentLength } = await fileStorage.read(file.storageKey);
  return { name: file.fileName, mimeType: file.mimeType, contentLength, body };
}

// Gone means gone. Stored files are deleted first: if that fails, the records stay and the
// user can retry (storage deletes are idempotent). Then one transaction removes the document,
// its versions, chunks and pending jobs, and redacts chat answers that quoted it.
export async function deleteDocument(userId: string, documentId: string): Promise<void> {
  const state = await findDocumentState(userId, documentId);
  if (!state) throw documentNotFound();
  for (const key of await listStorageKeys(userId, documentId)) await fileStorage.delete(key);
  await withTransaction(async () => {
    await deleteChunksForDocument(userId, documentId);
    await deleteJobsForDocument(userId, documentId);
    await deleteVersionsForDocument(userId, documentId);
    await redactDocumentCitations(userId, documentId);
    await deleteDocumentRecord(userId, documentId);
  });
}

// Account deletion, inside the caller's transaction: every document record of the user, with
// its versions, chunks and jobs. The caller deletes the stored files (the whole user folder).
export async function deleteAllDocumentRecords(userId: string): Promise<number> {
  await deleteAllChunksForUser(userId);
  await deleteAllJobsForUser(userId);
  await deleteAllVersionsForUser(userId);
  return deleteAllDocumentRecordsForUser(userId);
}

// The user's documents for chat's "what's in my vault?" replies (wired up in server.ts).
export async function listLibraryDocuments(userId: string): Promise<DocumentSummary[]> {
  const { items } = await listDocumentsForUser(userId, {
    page: 1,
    pageSize: PAGINATION.MAX_PAGE_SIZE,
  });
  return items;
}
