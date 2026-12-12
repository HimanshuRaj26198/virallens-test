import { registerJobHandler } from '@modules/jobs';
import { ingestVersionHandler } from './ingestion.service';

export function registerIngestionJobs(): void {
  registerJobHandler('ingest_version', ingestVersionHandler);
}
