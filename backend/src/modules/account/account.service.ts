import { confirmPassword } from '@modules/auth';
import { deleteAllThreads } from '@modules/chat';
import { deleteAllDocumentRecords } from '@modules/documents';
import { deleteUserRecord, incrementSessionVersion } from '@modules/users';
import { withTransaction } from '@shared/db/transaction';
import { logger } from '@shared/logger/logger';
import { fileStorage, userFolderPrefix } from '@shared/storage/file-storage';

type AccountOwner = { userId: string; userCode: string };

// Deleting an account removes everything the user gave us or that was made from it: files,
// versions, chunks and embeddings, summaries, jobs, conversations, and the user.
// - Sessions are revoked first, so no other tab can upload or ask while this runs.
// - Stored files go next (storage can't join a transaction): the whole user folder, which also
//   catches anything an interrupted upload left behind. Deletes are idempotent.
// - Then one transaction removes every record. If it fails, nothing is half-deleted and the
//   user can log in again and retry.
// A document mid-ingestion is safe: the worker finds its document gone and discards its work.
export async function deleteAccount(owner: AccountOwner, password: string): Promise<void> {
  const { userId, userCode } = owner;
  await confirmPassword(userId, password);
  await incrementSessionVersion(userId);

  const files = await fileStorage.deleteAllUnder(userFolderPrefix(userCode));
  const documents = await withTransaction(async () => {
    const count = await deleteAllDocumentRecords(userId);
    await deleteAllThreads(userId);
    await deleteUserRecord(userId);
    return count;
  });

  logger.info({ userId, documents, files }, 'Account deleted');
}
