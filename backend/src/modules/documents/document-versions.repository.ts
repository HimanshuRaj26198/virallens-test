import { trusted, type Types } from 'mongoose';
import { isValidObjectId } from '@shared/db/connection';
import { DocumentVersionModel } from './document-versions.model';
import type { NewVersion, VersionStatus, VersionSummary } from './documents.types';

// Every function takes userId and filters by it, like the documents repository.

type VersionRecord = {
  _id: Types.ObjectId;
  documentId: Types.ObjectId;
  versionNumber: number;
  fileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  status: VersionStatus;
  failureReason?: string | null;
  pageCount: number | null;
  createdAt: Date;
};

export type VersionFile = Pick<VersionRecord, 'fileName' | 'mimeType' | 'storageKey'>;

export async function createVersion(version: NewVersion): Promise<void> {
  const { id, ...fields } = version;
  await DocumentVersionModel.create([{ _id: id, ...fields }]);
}

export async function listVersions(userId: string, documentId: string): Promise<VersionSummary[]> {
  const records = await DocumentVersionModel.find({ userId, documentId })
    .sort({ versionNumber: -1 })
    .select('versionNumber fileName sizeBytes status failureReason pageCount createdAt')
    .lean<VersionRecord[]>();
  return records.map((record) => ({
    versionNumber: record.versionNumber,
    fileName: record.fileName,
    sizeBytes: record.sizeBytes,
    status: record.status,
    failureReason: record.failureReason ?? null,
    pageCount: record.pageCount ?? null,
    active: record.status === 'ready',
    createdAt: record.createdAt.toISOString(),
  }));
}

export async function findVersion(userId: string, versionId: string) {
  if (!isValidObjectId(versionId)) return null;
  return DocumentVersionModel.findOne({ _id: versionId, userId })
    .select('documentId versionNumber fileName storageKey mimeType sizeBytes status')
    .lean<VersionRecord>();
}

// The file to preview: the active version, or the newest one while none is active yet.
// Superseded versions are skipped: their stored file is already deleted.
export async function findPreviewFile(
  userId: string,
  documentId: string,
): Promise<VersionFile | null> {
  if (!isValidObjectId(documentId)) return null;
  const fields = 'fileName mimeType storageKey';
  const active = await DocumentVersionModel.findOne({ userId, documentId, status: 'ready' })
    .select(fields)
    .lean<VersionFile>();
  if (active) return active;
  return DocumentVersionModel.findOne({
    userId,
    documentId,
    status: trusted({ $ne: 'superseded' }),
  })
    .sort({ versionNumber: -1 })
    .select(fields)
    .lean<VersionFile>();
}

export async function listStorageKeys(userId: string, documentId: string): Promise<string[]> {
  const records = await DocumentVersionModel.find({ userId, documentId })
    .select('storageKey')
    .lean<{ storageKey: string }[]>();
  return records.map((record) => record.storageKey);
}

type VersionChanges = Partial<{
  status: VersionStatus;
  failureReason: string | null;
  pageCount: number | null;
  activatedAt: Date;
}>;

export async function updateVersion(
  userId: string,
  versionId: string,
  changes: VersionChanges,
): Promise<boolean> {
  const result = await DocumentVersionModel.updateOne(
    { _id: versionId, userId },
    { $set: changes },
  );
  return result.matchedCount === 1;
}

export async function deleteAllVersionsForUser(userId: string): Promise<void> {
  await DocumentVersionModel.deleteMany({ userId });
}

export async function deleteVersionsForDocument(userId: string, documentId: string) {
  await DocumentVersionModel.deleteMany({ userId, documentId });
}
