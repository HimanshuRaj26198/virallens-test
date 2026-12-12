import { Types } from 'mongoose';
import { RETRIEVAL } from '@shared/config/constants';
import { ChunkModel } from './chunks.model';
import type { NewChunk, RetrievedChunk } from './retrieval.types';

// Every function takes userId and filters by it, including the vector search.

export async function insertChunks(chunks: NewChunk[]): Promise<void> {
  if (!chunks.length) return;
  await ChunkModel.insertMany(chunks, { ordered: true });
}

export async function deleteChunksForVersion(userId: string, versionId: string): Promise<void> {
  await ChunkModel.deleteMany({ userId, versionId });
}

export async function deleteChunksForDocument(userId: string, documentId: string): Promise<void> {
  await ChunkModel.deleteMany({ userId, documentId });
}

export async function deleteAllChunksForUser(userId: string): Promise<void> {
  await ChunkModel.deleteMany({ userId });
}

export async function activateChunksForVersion(userId: string, versionId: string) {
  const result = await ChunkModel.updateMany({ userId, versionId }, { $set: { active: true } });
  return result.modifiedCount;
}

type SearchRecord = Omit<RetrievedChunk, 'id' | 'documentId' | 'location'> & {
  _id: Types.ObjectId;
  documentId: Types.ObjectId;
  location?: string | null;
};

// The owner filter runs inside $vectorSearch (userId and active are filter fields of the
// index), so other users' chunks and inactive versions are never candidates, not filtered out
// afterwards.
export async function searchActiveChunks(
  userId: string,
  queryVector: number[],
  limit: number,
): Promise<RetrievedChunk[]> {
  const records = await ChunkModel.aggregate<SearchRecord>([
    {
      $vectorSearch: {
        index: RETRIEVAL.VECTOR_INDEX_NAME,
        path: 'embedding',
        queryVector,
        numCandidates: limit * RETRIEVAL.CANDIDATES_PER_RESULT,
        limit,
        filter: { userId: new Types.ObjectId(userId), active: true },
      },
    },
    {
      $project: {
        documentId: 1,
        versionNumber: 1,
        documentName: 1,
        pageStart: 1,
        pageEnd: 1,
        location: 1,
        text: 1,
        score: { $meta: 'vectorSearchScore' },
      },
    },
  ]);
  return records.map(({ _id, documentId, location, ...rest }) => ({
    ...rest,
    id: _id.toString(),
    documentId: documentId.toString(),
    // Chunks stored before locations existed are all PDF pages.
    location: location ?? null,
  }));
}
