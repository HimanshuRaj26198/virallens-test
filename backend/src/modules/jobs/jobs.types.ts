export const JOB_TYPES = ['ingest_version'] as const;
export const JOB_STATUSES = ['queued', 'running', 'failed'] as const;

export type JobType = (typeof JOB_TYPES)[number];

export type NewJob = { type: JobType; userId: string; documentId: string; versionId: string };

export type ClaimedJob = NewJob & { id: string; attempts: number };

export type JobHandler = {
  run(job: ClaimedJob): Promise<void>;
  // Called once, when the job has failed for good (no retries left, or not retryable).
  onFinalFailure(job: ClaimedJob, error: unknown): Promise<void>;
};

// Thrown by a handler when retrying can't help (e.g. a password-protected PDF).
export class NonRetryableJobError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
