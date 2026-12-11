import { createHash, randomUUID } from 'node:crypto';
import { PDF_MIME_TYPE, UPLOAD_LIMITS } from '@shared/config/constants';
import {
  BadRequestError,
  NotFoundError,
  UnsupportedMediaTypeError,
} from '@shared/errors/app-error';
import type { Paginated, PaginationQuery } from '@shared/http/pagination';
import { logger } from '@shared/logger/logger';
import { buildUserFileKey, fileStorage } from '@shared/storage/file-storage';
import { isPdf } from '@utils/file-signature';
import { toDisplayFileName } from '@utils/file-name';
import {
  createDocument,
  deleteDocumentRecord,
  findStorageKey,
  listDocumentsForUser,
  newDocumentId,
} from './documents.repository';
import type { DocumentSummary, UploadedFile, UploadOwner } from './documents.types';

function assertUploadable(file: UploadedFile | undefined): asserts file is UploadedFile {
  if (!file) throw new BadRequestError('Choose a PDF file to upload.', 'FILE_REQUIRED');
  if (file.sizeBytes === 0) throw new BadRequestError('This file is empty.', 'EMPTY_FILE');
  if (!isPdf(file.buffer)) {
    throw new UnsupportedMediaTypeError(
      'Only PDF files are supported right now.',
      'UNSUPPORTED_FILE_TYPE',
    );
  }
}

// Stores the file under the owner's folder, then records it. If recording fails, the stored
// object is removed so storage never holds a file the app doesn't know about.
export async function uploadDocument(
  owner: UploadOwner,
  file: UploadedFile | undefined,
): Promise<DocumentSummary> {
  assertUploadable(file);
  const documentId = newDocumentId();
  const storageKey = buildUserFileKey(
    owner.userCode,
    'documents',
    documentId,
    `${randomUUID()}.pdf`,
  );

  await fileStorage.save({ key: storageKey, body: file.buffer, contentType: PDF_MIME_TYPE });
  try {
    return await createDocument({
      id: documentId,
      userId: owner.userId,
      name: toDisplayFileName(file.originalName, UPLOAD_LIMITS.DISPLAY_NAME_MAX_LENGTH),
      mimeType: PDF_MIME_TYPE,
      sizeBytes: file.sizeBytes,
      sha256: createHash('sha256').update(file.buffer).digest('hex'),
      storageKey,
    });
  } catch (error) {
    await fileStorage.delete(storageKey).catch((cleanupError: unknown) => {
      logger.error({ err: cleanupError, documentId }, 'Failed to remove orphaned upload');
    });
    throw error;
  }
}

export async function listDocuments(
  userId: string,
  pagination: PaginationQuery,
): Promise<Paginated<DocumentSummary>> {
  const { items, total } = await listDocumentsForUser(userId, pagination);
  return { items, total, page: pagination.page, pageSize: pagination.pageSize };
}

// Deletes the stored file first, then the record. If the storage delete fails, the record stays
// so the user can retry; storage deletes are idempotent, so a retry after a partial failure is safe.
export async function deleteDocument(userId: string, documentId: string): Promise<void> {
  const storageKey = await findStorageKey(userId, documentId);
  if (!storageKey) throw new NotFoundError('Document not found.', 'DOCUMENT_NOT_FOUND');
  await fileStorage.delete(storageKey);
  await deleteDocumentRecord(userId, documentId);
}
