import { createApp } from './app';
import { setDocumentDirectory } from '@modules/chat';
import { listLibraryDocuments, migrateLegacyDocuments } from '@modules/documents';
import { registerIngestionJobs } from '@modules/ingestion';
import { startJobWorker, stopJobWorker } from '@modules/jobs';
import { ensureVectorIndex } from '@modules/retrieval';
import { assignMissingUserCodes } from '@modules/users';
import { config } from '@shared/config/env';
import { connectDatabase, disconnectDatabase } from '@shared/db/connection';
import { logger } from '@shared/logger/logger';

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function prepareData(): Promise<void> {
  // Users created before userCode existed need one before they can upload.
  await assignMissingUserCodes();
  // Documents uploaded before versions existed become version 1 and are queued.
  await migrateLegacyDocuments();
  // Search can't work without the vector index; creating it is idempotent.
  await ensureVectorIndex();
}

// Connects modules that can't import each other without a cycle (see chat/document-directory).
function wireModules(): void {
  setDocumentDirectory(listLibraryDocuments);
}

async function start(): Promise<void> {
  wireModules();
  await connectDatabase();
  await prepareData();
  if (config.ingestion.workerEnabled) {
    registerIngestionJobs();
    await startJobWorker();
  }
  const server = createApp().listen(config.port, () => {
    logger.info(`API listening on http://localhost:${config.port}`);
  });

  const shutdown = (signal: string) => {
    logger.info(`${signal} received, shutting down`);
    // Force-exit if open connections or a long job keep the server from closing.
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
    server.close(() => {
      stopJobWorker()
        .then(disconnectDatabase)
        .then(() => process.exit(0))
        .catch((error: unknown) => {
          logger.error({ err: error }, 'Error during shutdown');
          process.exit(1);
        });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error: unknown) => {
  logger.fatal({ err: error }, 'Failed to start the API');
  process.exit(1);
});
