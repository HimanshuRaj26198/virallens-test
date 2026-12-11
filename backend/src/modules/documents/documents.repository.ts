import { Types } from 'mongoose';
import { isValidObjectId } from '@shared/db/connection';
import type { PaginationQuery } from '@shared/http/pagination';
import { toSkip } from '@shared/http/pagination';
import { DocumentModel } from './documents.model';
import type { DocumentStatus, DocumentSummary, NewDocument } from './documents.types';

// Every function here takes userId and filters by it: a document is only ever visible to,
// or deletable by, its owner.

type DocumentRecord = {
  _id: Types.ObjectId;
  name: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  failureReason?: string;
  createdAt: Date;
};

const SUMMARY_FIELDS = 'name mimeType sizeBytes status failureReason createdAt';

function toSummary(record: DocumentRecord): DocumentSummary {
  return {
    id: record._id.toString(),
    name: record.name,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    status: record.status,
    failureReason: record.failureReason ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}

export function newDocumentId(): string {
  return new Types.ObjectId().toString();
}

export async function createDocument(document: NewDocument): Promise<DocumentSummary> {
  const { id, ...fields } = document;
  const created = await DocumentModel.create({ _id: id, ...fields });
  return toSummary(created.toObject<DocumentRecord>());
}

export async function listDocumentsForUser(
  userId: string,
  pagination: PaginationQuery,
): Promise<{ items: DocumentSummary[]; total: number }> {
  const [records, total] = await Promise.all([
    DocumentModel.find({ userId })
      .sort({ createdAt: -1, _id: -1 })
      .skip(toSkip(pagination))
      .limit(pagination.pageSize)
      .select(SUMMARY_FIELDS)
      .lean<DocumentRecord[]>(),
    DocumentModel.countDocuments({ userId }),
  ]);
  return { items: records.map(toSummary), total };
}

export async function findStorageKey(userId: string, documentId: string): Promise<string | null> {
  if (!isValidObjectId(documentId)) return null;
  const record = await DocumentModel.findOne({ _id: documentId, userId })
    .select('storageKey')
    .lean<{ storageKey: string }>();
  return record?.storageKey ?? null;
}

export async function deleteDocumentRecord(userId: string, documentId: string): Promise<boolean> {
  if (!isValidObjectId(documentId)) return false;
  const result = await DocumentModel.deleteOne({ _id: documentId, userId });
  return result.deletedCount === 1;
}
