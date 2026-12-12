import type { Types } from 'mongoose';
import { insertJob } from '@modules/jobs';
import { withTransaction } from '@shared/db/transaction';
import { logger } from '@shared/logger/logger';
import { createVersion } from './document-versions.repository';
import { newObjectId } from './documents.repository';
import { DocumentModel } from './documents.model';

// Before versions existed, a document held its file directly. Each such document becomes
// version 1 of itself and is queued for processing. Runs at startup; does nothing once every
// document has been moved. Uses the native driver because the old fields are no longer in the
// (strict) schema.

type LegacyDocument = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  name: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  storageKey: string;
};

async function migrateDocument(legacy: LegacyDocument): Promise<void> {
  const documentId = legacy._id.toString();
  const userId = legacy.userId.toString();
  const versionId = newObjectId();
  await withTransaction(async (session) => {
    await createVersion({
      id: versionId,
      documentId,
      userId,
      versionNumber: 1,
      fileName: legacy.name,
      storageKey: legacy.storageKey,
      mimeType: legacy.mimeType,
      sizeBytes: legacy.sizeBytes,
      sha256: legacy.sha256,
    });
    await DocumentModel.collection.updateOne(
      { _id: legacy._id, userId: legacy.userId },
      {
        $set: {
          status: 'uploaded',
          versionCount: 1,
          activeVersionId: null,
          activeVersionNumber: null,
          pendingVersion: { versionNumber: 1, status: 'uploaded' },
          pageCount: null,
          summary: null,
          suggestedQuestions: [],
        },
        $unset: { storageKey: '', sha256: '', failureReason: '' },
      },
      { session },
    );
    await insertJob({ type: 'ingest_version', userId, documentId, versionId });
  });
}

export async function migrateLegacyDocuments(): Promise<void> {
  const legacy = await DocumentModel.collection
    .find<LegacyDocument>({ storageKey: { $exists: true } })
    .toArray();
  for (const document of legacy) await migrateDocument(document);
  if (legacy.length) logger.info({ migrated: legacy.length }, 'Moved documents to versions');
}
