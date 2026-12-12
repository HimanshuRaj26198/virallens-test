import { model, Schema } from 'mongoose';
import { JOB_STATUSES, JOB_TYPES } from './jobs.types';

const jobSchema = new Schema(
  {
    type: { type: String, enum: JOB_TYPES, required: true, immutable: true },
    userId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    documentId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    versionId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    status: { type: String, enum: JOB_STATUSES, required: true, default: 'queued' },
    attempts: { type: Number, required: true, default: 0 },
    runAfter: { type: Date, required: true, default: () => new Date() },
    lockedAt: { type: Date },
    // An error code only, never a message: messages can quote document text.
    lastErrorCode: { type: String },
  },
  { timestamps: true, strict: 'throw', collection: 'jobs' },
);

// One job per version and type: enqueueing twice is a no-op, so retries can't duplicate work.
jobSchema.index({ versionId: 1, type: 1 }, { unique: true });
jobSchema.index({ status: 1, runAfter: 1 });
jobSchema.index({ documentId: 1 });
jobSchema.index({ userId: 1 });

export const JobModel = model('Job', jobSchema);
