import { config } from '@shared/config/env';
import { RETRIEVAL } from '@shared/config/constants';
import { logger } from '@shared/logger/logger';
import { ChunkModel } from './chunks.model';

const NAMESPACE_EXISTS = 48;

// userId and active must be filter fields: the search filters on them inside the index.
function indexDefinition() {
  return {
    fields: [
      {
        type: 'vector',
        path: 'embedding',
        numDimensions: config.llm.embeddingDimensions,
        similarity: 'cosine',
      },
      { type: 'filter', path: 'userId' },
      { type: 'filter', path: 'active' },
      { type: 'filter', path: 'documentId' },
    ],
  };
}

async function ensureCollection(): Promise<void> {
  try {
    await ChunkModel.createCollection();
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? error.code : undefined;
    if (code !== NAMESPACE_EXISTS) throw error;
  }
}

function dimensionsOf(definition: unknown): number | undefined {
  if (typeof definition !== 'object' || definition === null || !('fields' in definition)) {
    return undefined;
  }
  const fields = Array.isArray(definition.fields) ? (definition.fields as unknown[]) : [];
  for (const field of fields) {
    if (typeof field === 'object' && field && 'numDimensions' in field) {
      return Number(field.numDimensions);
    }
  }
  return undefined;
}

// Creates the Atlas vector index if it's missing. Idempotent: run at startup and by
// `npm run search-index`. A new index takes a minute or so to build before searches use it.
export async function ensureVectorIndex(): Promise<void> {
  await ensureCollection();
  const existing = (await ChunkModel.listSearchIndexes()).find(
    (index) => index.name === RETRIEVAL.VECTOR_INDEX_NAME,
  );
  if (!existing) {
    await ChunkModel.createSearchIndex({
      name: RETRIEVAL.VECTOR_INDEX_NAME,
      type: 'vectorSearch',
      definition: indexDefinition(),
    });
    logger.info({ index: RETRIEVAL.VECTOR_INDEX_NAME }, 'Vector search index created');
    return;
  }
  const dimensions = dimensionsOf(existing.latestDefinition);
  if (dimensions !== config.llm.embeddingDimensions) {
    // Changing the embedding model needs a re-index; doing it silently would break search.
    logger.error(
      { index: existing.name, dimensions, expected: config.llm.embeddingDimensions },
      'Vector index dimensions do not match OPENAI_EMBEDDING_DIMENSIONS',
    );
  }
}
