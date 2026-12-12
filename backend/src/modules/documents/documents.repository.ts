import { Types } from 'mongoose';
import { isValidObjectId } from '@shared/db/connection';
import type { PaginationQuery } from '@shared/http/pagination';
import { toSkip } from '@shared/http/pagination';
import { DocumentModel } from './documents.model';
import type {
  DocumentStatus,
  DocumentSummary,
  NewDocument,
  PendingVersion,
} from './documents.types';

// Every function here takes userId and filters by it: a document is only ever visible to,
// changeable or deletable by its owner.

type DocumentRecord = {
  _id: Types.ObjectId;
  name: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  failureReason?: string | null;
  versionCount: number;
  activeVersionId: Types.ObjectId | null;
  activeVersionNumber: number | null;
  pendingVersion: (Omit<PendingVersion, 'failureReason'> & { failureReason?: string }) | null;
  pageCount: number | null;
  summary: string | null;
  suggestedQuestions: string[];
  createdAt: Date;
  updatedAt: Date;
};

export type DocumentState = Pick<
  DocumentRecord,
  'name' | 'versionCount' | 'activeVersionId' | 'pendingVersion'
>;

const SUMMARY_FIELDS =
  'name mimeType sizeBytes status failureReason versionCount activeVersionNumber pendingVersion pageCount summary suggestedQuestions createdAt updatedAt';

function toSummary(record: DocumentRecord): DocumentSummary {
  const pending = record.pendingVersion;
  return {
    id: record._id.toString(),
    name: record.name,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    status: record.status,
    failureReason: record.failureReason ?? null,
    versionCount: record.versionCount,
    activeVersionNumber: record.activeVersionNumber ?? null,
    pendingVersion: pending ? { ...pending, failureReason: pending.failureReason ?? null } : null,
    pageCount: record.pageCount ?? null,
    summary: record.summary ?? null,
    suggestedQuestions: record.suggestedQuestions ?? [],
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function newObjectId(): string {
  return new Types.ObjectId().toString();
}

export async function createDocument(document: NewDocument): Promise<void> {
  const { id, ...fields } = document;
  await DocumentModel.create([
    {
      _id: id,
      ...fields,
      versionCount: 1,
      pendingVersion: { versionNumber: 1, status: 'uploaded' },
    },
  ]);
}

export async function findDocumentSummary(userId: string, documentId: string) {
  if (!isValidObjectId(documentId)) return null;
  const record = await DocumentModel.findOne({ _id: documentId, userId })
    .select(SUMMARY_FIELDS)
    .lean<DocumentRecord>();
  return record ? toSummary(record) : null;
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

export async function findDocumentState(userId: string, documentId: string) {
  if (!isValidObjectId(documentId)) return null;
  return DocumentModel.findOne({ _id: documentId, userId })
    .select('name versionCount activeVersionId pendingVersion')
    .lean<DocumentState>();
}

// Optimistic lock on versionCount: if two new versions race, only one reserves the number.
export async function reserveNextVersion(
  userId: string,
  documentId: string,
  currentCount: number,
): Promise<boolean> {
  const result = await DocumentModel.updateOne(
    { _id: documentId, userId, versionCount: currentCount },
    {
      $inc: { versionCount: 1 },
      $set: { pendingVersion: { versionNumber: currentCount + 1, status: 'uploaded' } },
    },
  );
  return result.modifiedCount === 1;
}

type DocumentChanges = Partial<{
  status: DocumentStatus;
  failureReason: string | null;
  activeVersionId: string;
  activeVersionNumber: number;
  pendingVersion: PendingVersion | null;
  sizeBytes: number;
  mimeType: string;
  pageCount: number | null;
  summary: string | null;
  suggestedQuestions: string[];
}>;

export async function updateDocument(
  userId: string,
  documentId: string,
  changes: DocumentChanges,
): Promise<boolean> {
  const result = await DocumentModel.updateOne({ _id: documentId, userId }, { $set: changes });
  return result.matchedCount === 1;
}

export async function deleteAllDocumentRecordsForUser(userId: string): Promise<number> {
  const result = await DocumentModel.deleteMany({ userId });
  return result.deletedCount;
}

export async function deleteDocumentRecord(userId: string, documentId: string): Promise<boolean> {
  if (!isValidObjectId(documentId)) return false;
  const result = await DocumentModel.deleteOne({ _id: documentId, userId });
  return result.deletedCount === 1;
}
