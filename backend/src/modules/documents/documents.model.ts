import { model, Schema } from 'mongoose';
import { DOCUMENT_STATUSES, UPLOAD_LIMITS, VERSION_STATUSES } from '@shared/config/constants';

// The newest version while it isn't (yet) the active one: being processed, or failed.
const pendingVersionSchema = new Schema(
  {
    versionNumber: { type: Number, required: true },
    status: { type: String, enum: VERSION_STATUSES, required: true },
    failureReason: { type: String },
  },
  { _id: false },
);

// A document is the user-facing item; its files live in documentVersions. The fields below
// copy the active version's details so the vault can list documents in one query. They are
// only ever changed inside the same transaction as the versions they describe.
const documentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    // Sanitized original file name of the first upload, for display only.
    name: { type: String, required: true, maxlength: UPLOAD_LIMITS.DISPLAY_NAME_MAX_LENGTH },
    mimeType: { type: String, required: true },
    status: { type: String, enum: DOCUMENT_STATUSES, required: true, default: 'uploaded' },
    failureReason: { type: String },
    versionCount: { type: Number, required: true, default: 0 },
    activeVersionId: { type: Schema.Types.ObjectId, default: null },
    activeVersionNumber: { type: Number, default: null },
    pendingVersion: { type: pendingVersionSchema, default: null },
    sizeBytes: { type: Number, required: true, min: 1 },
    pageCount: { type: Number, default: null },
    // Written by ingestion, so a reader knows what a document by someone else is about.
    summary: { type: String, default: null },
    suggestedQuestions: { type: [String], default: [] },
  },
  { timestamps: true, strict: 'throw', collection: 'documents' },
);

// Every query is scoped by userId; listing is newest first.
documentSchema.index({ userId: 1, createdAt: -1 });

export const DocumentModel = model('Document', documentSchema);
