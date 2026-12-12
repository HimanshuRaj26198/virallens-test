import { config } from '@shared/config/env';
import { INGESTION } from '@shared/config/constants';
import { openai } from './openai-client';

// The one embeddings client. Queries and chunks must use the same model and dimensions, or
// their vectors are not comparable: both come from config, and the vector index uses the same.
export async function embedTexts(texts: string[], signal?: AbortSignal): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let start = 0; start < texts.length; start += INGESTION.EMBEDDING_BATCH_SIZE) {
    const batch = texts.slice(start, start + INGESTION.EMBEDDING_BATCH_SIZE);
    const response = await openai.embeddings.create(
      {
        model: config.llm.embeddingModel,
        dimensions: config.llm.embeddingDimensions,
        input: batch,
      },
      { signal },
    );
    // The API returns one embedding per input, tagged with its position.
    const ordered = [...response.data].sort((a, b) => a.index - b.index);
    vectors.push(...ordered.map((item) => item.embedding));
  }
  return vectors;
}

export async function embedText(text: string, signal?: AbortSignal): Promise<number[]> {
  const [vector] = await embedTexts([text], signal);
  if (!vector) throw new Error('The embeddings API returned no vector.');
  return vector;
}
