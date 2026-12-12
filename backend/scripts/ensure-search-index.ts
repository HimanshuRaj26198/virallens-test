// Creates the Atlas vector search index for chunks if it doesn't exist yet.
// Usage: npm run search-index   (the API also does this at startup)
import { ensureVectorIndex } from '@modules/retrieval';
import { connectDatabase, disconnectDatabase } from '@shared/db/connection';
import { logger } from '@shared/logger/logger';

async function main(): Promise<void> {
  await connectDatabase();
  try {
    await ensureVectorIndex();
    logger.info('Vector search index is in place');
  } finally {
    await disconnectDatabase();
  }
}

main().catch((error: unknown) => {
  logger.fatal({ err: error }, 'Could not ensure the vector search index');
  process.exit(1);
});
