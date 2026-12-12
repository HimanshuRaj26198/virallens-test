import { trusted, type Types } from 'mongoose';
import { JOBS } from '@shared/config/constants';
import { JobModel } from './jobs.model';
import type { ClaimedJob, JobType, NewJob } from './jobs.types';

type JobRecord = {
  _id: Types.ObjectId;
  type: JobType;
  userId: Types.ObjectId;
  documentId: Types.ObjectId;
  versionId: Types.ObjectId;
  attempts: number;
};

function toClaimedJob(record: JobRecord): ClaimedJob {
  return {
    id: record._id.toString(),
    type: record.type,
    userId: record.userId.toString(),
    documentId: record.documentId.toString(),
    versionId: record.versionId.toString(),
    attempts: record.attempts,
  };
}

// Joins the caller's transaction (see shared/db/transaction), so a job exists only if the
// version it processes does.
export async function insertJob(job: NewJob): Promise<void> {
  await JobModel.create([job]);
}

// Atomically takes the oldest job that is due, or one whose worker died mid-run.
export async function claimNextJob(now: Date): Promise<ClaimedJob | null> {
  const staleBefore = new Date(now.getTime() - JOBS.LOCK_TIMEOUT_MS);
  const record = await JobModel.findOneAndUpdate(
    {
      $or: [
        { status: 'queued', runAfter: trusted({ $lte: now }) },
        { status: 'running', lockedAt: trusted({ $lt: staleBefore }) },
      ],
    },
    { $set: { status: 'running', lockedAt: now }, $inc: { attempts: 1 } },
    { sort: { runAfter: 1 }, new: true },
  ).lean<JobRecord>();
  return record ? toClaimedJob(record) : null;
}

export async function completeJob(jobId: string): Promise<void> {
  await JobModel.deleteOne({ _id: jobId });
}

export async function scheduleRetry(jobId: string, runAfter: Date, errorCode: string) {
  await JobModel.updateOne(
    { _id: jobId },
    { $set: { status: 'queued', runAfter, lastErrorCode: errorCode }, $unset: { lockedAt: 1 } },
  );
}

export async function markJobFailed(jobId: string, errorCode: string): Promise<void> {
  await JobModel.updateOne(
    { _id: jobId },
    { $set: { status: 'failed', lastErrorCode: errorCode }, $unset: { lockedAt: 1 } },
  );
}

// Jobs left "running" by a previous process of this single-worker app never finish on their
// own: put them back in the queue at startup instead of waiting for the lock to expire.
export async function requeueRunningJobs(): Promise<number> {
  const result = await JobModel.updateMany(
    { status: 'running' },
    { $set: { status: 'queued' }, $unset: { lockedAt: 1 } },
  );
  return result.modifiedCount;
}

export async function deleteAllJobsForUser(userId: string): Promise<void> {
  await JobModel.deleteMany({ userId });
}

export async function deleteJobsForDocument(userId: string, documentId: string): Promise<void> {
  await JobModel.deleteMany({ userId, documentId });
}
