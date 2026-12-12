import { JOBS } from '@shared/config/constants';
import { logger } from '@shared/logger/logger';
import {
  claimNextJob,
  completeJob,
  markJobFailed,
  requeueRunningJobs,
  scheduleRetry,
} from './jobs.repository';
import type { ClaimedJob, JobHandler, JobType } from './jobs.types';
import { NonRetryableJobError } from './jobs.types';

// A small in-process worker: it polls the jobs collection and runs one job at a time. Because
// jobs live in MongoDB, a restart loses nothing: queued jobs wait and interrupted ones re-run.

const handlers = new Map<JobType, JobHandler>();
let running = false;
let timer: NodeJS.Timeout | undefined;
let current: Promise<void> | undefined;

export function registerJobHandler(type: JobType, handler: JobHandler): void {
  handlers.set(type, handler);
}

function errorCode(error: unknown): string {
  if (error instanceof NonRetryableJobError) return error.code;
  if (error instanceof Error) return error.name;
  return 'UNKNOWN';
}

async function fail(job: ClaimedJob, handler: JobHandler, error: unknown): Promise<void> {
  const code = errorCode(error);
  const retryable = !(error instanceof NonRetryableJobError);
  if (retryable && job.attempts < JOBS.MAX_ATTEMPTS) {
    const delay = JOBS.RETRY_BASE_DELAY_MS * 2 ** (job.attempts - 1);
    logger.warn({ jobId: job.id, attempts: job.attempts, code }, 'Job failed, will retry');
    await scheduleRetry(job.id, new Date(Date.now() + delay), code);
    return;
  }
  logger.error({ jobId: job.id, attempts: job.attempts, code, err: error }, 'Job failed');
  await markJobFailed(job.id, code);
  await handler.onFinalFailure(job, error);
}

async function runJob(job: ClaimedJob): Promise<void> {
  const handler = handlers.get(job.type);
  if (!handler) {
    await markJobFailed(job.id, 'NO_HANDLER');
    return;
  }
  const log = logger.child({ jobId: job.id, type: job.type, userId: job.userId });
  log.info({ attempt: job.attempts }, 'Job started');
  try {
    await handler.run(job);
    await completeJob(job.id);
    log.info('Job finished');
  } catch (error) {
    await fail(job, handler, error);
  }
}

// Runs every due job, then sleeps until the next poll.
async function drainQueue(): Promise<void> {
  while (running) {
    const job = await claimNextJob(new Date());
    if (!job) return;
    await runJob(job);
  }
}

function scheduleNextPoll(): void {
  if (!running) return;
  timer = setTimeout(() => {
    current = drainQueue()
      .catch((error: unknown) => logger.error({ err: error }, 'Job worker poll failed'))
      .finally(scheduleNextPoll);
  }, JOBS.POLL_INTERVAL_MS);
}

export async function startJobWorker(): Promise<void> {
  if (running) return;
  const requeued = await requeueRunningJobs();
  if (requeued) logger.info({ requeued }, 'Requeued jobs interrupted by the last shutdown');
  running = true;
  scheduleNextPoll();
  logger.info('Job worker started');
}

// Stops polling and waits for the job in progress, so shutdown doesn't cut it off mid-write.
export async function stopJobWorker(): Promise<void> {
  running = false;
  clearTimeout(timer);
  await current;
}
