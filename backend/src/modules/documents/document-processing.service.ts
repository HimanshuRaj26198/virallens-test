import { activateChunksForVersion, deleteChunksForVersion } from '@modules/retrieval';
import { withTransaction } from '@shared/db/transaction';
import { logger } from '@shared/logger/logger';
import { fileStorage } from '@shared/storage/file-storage';
import { findVersion, updateVersion } from './document-versions.repository';
import { findDocumentState, updateDocument } from './documents.repository';
import type { ActivationInput, VersionForProcessing } from './documents.types';

// The ingestion side of documents: what the worker may read and how a version's status moves.
// Every change to a version and the document fields that mirror it happens in one transaction.

export async function getVersionForProcessing(
  userId: string,
  versionId: string,
): Promise<VersionForProcessing | null> {
  const version = await findVersion(userId, versionId);
  if (!version) return null;
  const documentId = version.documentId.toString();
  const state = await findDocumentState(userId, documentId);
  if (!state) return null;
  return {
    userId,
    documentId,
    versionId,
    versionNumber: version.versionNumber,
    documentName: state.name,
    storageKey: version.storageKey,
    mimeType: version.mimeType,
    status: version.status,
  };
}

export async function markVersionProcessing(version: VersionForProcessing): Promise<void> {
  const { userId, documentId, versionId, versionNumber } = version;
  await withTransaction(async () => {
    await updateVersion(userId, versionId, { status: 'processing', failureReason: null });
    const state = await findDocumentState(userId, documentId);
    if (!state) return;
    await updateDocument(userId, documentId, {
      // A document that already has an active version stays ready (and answerable).
      ...(state.activeVersionId ? {} : { status: 'processing', failureReason: null }),
      pendingVersion: { versionNumber, status: 'processing', failureReason: null },
    });
  });
}

// One transaction: the new version's chunks become searchable, the previous version's chunks
// are deleted and the document points at the new version. Retrieval can never see both
// versions, or neither. Returns false if the document was deleted while it was processed.
export async function activateVersion(input: ActivationInput): Promise<boolean> {
  const { userId, documentId, versionId } = input;
  const supersededKey = await withTransaction(async () => {
    const version = await findVersion(userId, versionId);
    const state = await findDocumentState(userId, documentId);
    if (!version || !state) return undefined;
    const previousId = state.activeVersionId?.toString();
    let previousKey: string | null = null;
    if (previousId && previousId !== versionId) {
      const previous = await findVersion(userId, previousId);
      await deleteChunksForVersion(userId, previousId);
      await updateVersion(userId, previousId, { status: 'superseded' });
      previousKey = previous?.storageKey ?? null;
    }
    await activateChunksForVersion(userId, versionId);
    await updateVersion(userId, versionId, {
      status: 'ready',
      failureReason: null,
      pageCount: input.pageCount,
      activatedAt: new Date(),
    });
    await updateDocument(userId, documentId, {
      status: 'ready',
      failureReason: null,
      activeVersionId: versionId,
      activeVersionNumber: version.versionNumber,
      pendingVersion: null,
      sizeBytes: version.sizeBytes,
      // A new version may be another format (a Word file replaced by its PDF).
      mimeType: version.mimeType,
      pageCount: input.pageCount,
      summary: input.summary,
      suggestedQuestions: input.suggestedQuestions,
    });
    return previousKey;
  });
  if (supersededKey === undefined) return false;
  // The old file is no longer needed: no answer may come from it. Done after the commit, so a
  // rolled-back activation never loses the file that is still active.
  if (supersededKey) {
    await fileStorage.delete(supersededKey).catch((error: unknown) => {
      logger.error({ err: error, documentId }, 'Failed to delete superseded version file');
    });
  }
  return true;
}

type FailureInput = { userId: string; documentId: string; versionId: string; reason: string };

// A failed new version leaves the previous version active; the user sees why it failed.
export async function failVersion({ userId, documentId, versionId, reason }: FailureInput) {
  await withTransaction(async () => {
    const version = await findVersion(userId, versionId);
    const state = await findDocumentState(userId, documentId);
    if (!version || !state) return;
    await updateVersion(userId, versionId, { status: 'failed', failureReason: reason });
    await updateDocument(userId, documentId, {
      ...(state.activeVersionId ? {} : { status: 'failed', failureReason: reason }),
      pendingVersion: {
        versionNumber: version.versionNumber,
        status: 'failed',
        failureReason: reason,
      },
    });
  });
}
