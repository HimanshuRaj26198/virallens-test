import { config } from '@shared/config/env';
import { embedText } from '@shared/llm/embeddings';
import { logger } from '@shared/logger/logger';
import { searchActiveChunks } from './retrieval.repository';
import type { SearchResult } from './retrieval.types';

type SearchOptions = { userId: string; query: string; signal?: AbortSignal };

// Finds the user's passages most relevant to the query, then applies the relevance gate:
// anything below the minimum score is dropped, so weak matches can't be dressed up as answers.
export async function searchUserChunks({
  userId,
  query,
  signal,
}: SearchOptions): Promise<SearchResult> {
  const queryVector = await embedText(query, signal);
  const candidates = await searchActiveChunks(userId, queryVector, config.rag.topK);
  const chunks = candidates.filter((chunk) => chunk.score >= config.rag.minScore);
  const bestScore = candidates[0]?.score ?? null;
  // Scores and counts only: enough to tune the threshold, nothing about the content.
  logger.debug(
    { userId, candidates: candidates.length, passed: chunks.length, bestScore },
    'Retrieval finished',
  );
  return { chunks, bestScore };
}
